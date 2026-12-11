import type { Question } from '@/content/schema';
import { withoutNotes } from '../content/swedishText';
import { isClosedClass } from './lexicon';
import { hashSeed, mulberry32, weightedSample } from './prng';

export interface ItemStat {
  seen: number;
  correct: number;
  lastCorrect: boolean | null;
}

export interface SelectionContext {
  /** Question ids shown in the immediately previous attempt of this same lesson. */
  previousRunIds: string[];
  /** Global per-question stats, keyed by question id. */
  itemStats: Record<string, ItemStat>;
}

const DIFFICULTY_MULTIPLIER: Record<number, number> = { 1: 0.9, 2: 1.0, 3: 1.15 };

export function weightFor(question: Question, ctx: SelectionContext): number {
  const stat = ctx.itemStats[question.id];
  let base: number;
  if (!stat || stat.seen === 0) base = 3.0;
  else if (stat.lastCorrect === false) base = 2.5;
  else if (stat.correct >= 3) base = 0.4;
  else base = 1.0;
  return base * (DIFFICULTY_MULTIPLIER[question.difficulty] ?? 1.0);
}

/** A word may be the subject of at most this many questions in one run. */
export const MAX_QUESTIONS_PER_LEMMA = 2;

const lemmaKey = (text: string) => withoutNotes(text).toLowerCase().trim();

/**
 * The words a question is about, normalised. Generated questions carry a `lemma`; a handwritten
 * listening question is about the word it plays, and a handwritten multiple-choice question about
 * its right answer when that is Swedish text (not a translation, not a function word).
 */
export function lemmasOf(question: Question): string[] {
  const out = new Set<string>();
  if (question.lemma) out.add(lemmaKey(question.lemma));
  if (question.type === 'listen') out.add(lemmaKey(question.audioText));
  if (!question.lemma && (question.type === 'mc' || question.type === 'listen')) {
    const correct = question.choices[question.answer];
    if (typeof correct === 'string' && !/[Ѐ-ӿ]/.test(correct)) {
      const key = lemmaKey(correct);
      // "en"/"ett", "och": an answer that is a function word says nothing about the topic.
      if (key.length >= 3 && !isClosedClass(key)) out.add(key);
    }
  }
  out.delete('');
  return [...out];
}

/** The wrong options of a choice question: the same set twice in a row feels like the same question. */
function distractorSignature(question: Question): string | null {
  if (question.type !== 'mc' && question.type !== 'listen') return null;
  if (question.choices.length < 3) return null;
  return JSON.stringify(
    question.choices
      .filter((_, i) => i !== question.answer)
      .map((c) => JSON.stringify(c))
      .sort(),
  );
}

/** Two questions that should not be neighbours: same question, same word, same set of wrong options. */
export function sameSubject(a: Question, b: Question): boolean {
  if (a.id === b.id) return true;
  const lemmas = lemmasOf(b);
  if (lemmasOf(a).some((l) => lemmas.includes(l))) return true;
  const sig = distractorSignature(a);
  return sig !== null && sig === distractorSignature(b);
}

/**
 * Replaces the questions that would make a word appear more than `MAX_QUESTIONS_PER_LEMMA` times
 * with others drawn (by the same SRS weights) from `spare`, so the run keeps its length. When
 * nothing else is left the original stays: a run is never shortened for this.
 * `base` holds questions already in the run that count towards the limit.
 */
export function capLemmaRepeats(
  picked: Question[],
  spare: Question[],
  weightOf: (q: Question) => number,
  rng: () => number,
  base: Question[] = [],
): Question[] {
  const counts = new Map<string, number>();
  const add = (q: Question) => lemmasOf(q).forEach((l) => counts.set(l, (counts.get(l) ?? 0) + 1));
  const full = (q: Question) => lemmasOf(q).some((l) => (counts.get(l) ?? 0) >= MAX_QUESTIONS_PER_LEMMA);
  base.forEach(add);
  const taken = new Set([...picked, ...base].map((q) => q.id));
  const out: Question[] = [];
  for (const q of picked) {
    if (!full(q)) {
      add(q);
      out.push(q);
      continue;
    }
    const [replacement] = weightedSample(
      spare.filter((c) => !taken.has(c.id) && !full(c)),
      weightOf,
      1,
      rng,
    );
    const chosen = replacement ?? q;
    taken.add(chosen.id);
    add(chosen);
    out.push(chosen);
  }
  return out;
}

/**
 * Reorders a run so neighbours are not about the same thing (`sameSubject`). A conflicting
 * question is first moved forward past the next one that does not conflict; any conflict left
 * (typically at the end of the run) is repaired by swapping with an earlier question when that
 * lowers the number of conflicts. Best effort and deterministic; nothing is added or removed.
 * `previous` is the question just before the first.
 */
export function spaceOut(questions: Question[], previous: Question | null = null): Question[] {
  const out = [...questions];
  for (let i = 0; i < out.length; i++) {
    const before = i === 0 ? previous : out[i - 1];
    if (!before || !sameSubject(before, out[i])) continue;
    const j = out.findIndex((q, k) => k > i && !sameSubject(before, q));
    if (j < 0) continue;
    const [moved] = out.splice(j, 1);
    out.splice(i, 0, moved);
  }

  const conflicts = (list: Question[]) =>
    list.reduce((n, q, i) => {
      const before = i === 0 ? previous : list[i - 1];
      return n + (before && sameSubject(before, q) ? 1 : 0);
    }, 0);
  let remaining = conflicts(out);
  for (let i = 0; i < out.length && remaining > 0; i++) {
    const before = i === 0 ? previous : out[i - 1];
    if (!before || !sameSubject(before, out[i])) continue;
    for (let k = 0; k < out.length; k++) {
      if (k === i) continue;
      [out[i], out[k]] = [out[k], out[i]];
      const now = conflicts(out);
      if (now < remaining) {
        remaining = now;
        break;
      }
      [out[i], out[k]] = [out[k], out[i]];
    }
  }
  return out;
}

/**
 * Picks `count` questions from `pool` using weighted sampling without replacement.
 * Excludes items from the previous run unless that would leave too few to choose from
 * (see SPEC.md §6.1). A post-pass then keeps one word from taking over the run — at most
 * `MAX_QUESTIONS_PER_LEMMA` questions about it, never two in a row — without changing the
 * run's length or the weighting.
 */
export function selectQuestions(
  pool: Question[],
  count: number,
  seed: string,
  ctx: SelectionContext,
): Question[] {
  const rng = mulberry32(hashSeed(seed));
  const withoutPrevious = pool.filter((q) => !ctx.previousRunIds.includes(q.id));
  const eligible = withoutPrevious.length >= count ? withoutPrevious : pool;
  const picked = weightedSample(eligible, (q) => weightFor(q, ctx), Math.min(count, eligible.length), rng);
  const chosen = new Set(picked.map((q) => q.id));
  const capped = capLemmaRepeats(
    picked,
    eligible.filter((q) => !chosen.has(q.id)),
    (q) => weightFor(q, ctx),
    mulberry32(hashSeed(`${seed}:limit`)),
  );
  return spaceOut(capped);
}
