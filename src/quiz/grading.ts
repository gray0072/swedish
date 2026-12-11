import { pairNativeKey, resolveChoice, type Question } from '../content/schema';
import { PLACEHOLDER, acceptedSpellings } from '../content/swedishText';
import { isClosedClass, isKnownWord } from './lexicon';
import { foldPunctuation, sameToken } from './orderTokens';

export type Answer =
  | { kind: 'mc'; choiceIndex: number }
  | { kind: 'listen'; choiceIndex: number }
  | { kind: 'type-answer'; text: string }
  | { kind: 'gap'; text: string }
  | { kind: 'order'; order: number[] }
  | { kind: 'match'; pairs: Array<[number, number]> }
  | { kind: 'true-false'; value: boolean };

export interface GradeResult {
  correct: boolean;
  /** True when accepted via a near-miss spelling (one slip of the finger) — reduced credit. */
  almost?: boolean;
  /** For an "almost" answer: the spelling the learner should have typed. */
  spelling?: string;
  /** For an "almost" answer: the only slip was a missing or wrong å, ä, ö. */
  missingDiacritics?: boolean;
}

/**
 * trim, case-fold, drop punctuation of every kind — ASCII and typographic alike (curly quotes,
 * « », — – dashes, …). å ä ö are letters, not punctuation, and stay. Composed (NFC) so a
 * keyboard that types "a" + a combining diaeresis still gives "ä".
 */
export function normalizeAnswer(text: string): string {
  return foldPunctuation(text)
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}
const normalize = normalizeAnswer;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A spelling with a `[…]` placeholder: the placeholder matches up to three free words, or none. */
function matchesPlaceholder(spelling: string, normInput: string): boolean {
  const pattern = spelling
    .split(PLACEHOLDER)
    .map((part) => escapeRegExp(normalize(part)))
    .join('\\s*(?:\\S+\\s*){0,3}');
  return new RegExp(`^${pattern}$`).test(normInput);
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

/** Optimal-string-alignment distance: like Levenshtein, but swapping two neighbours costs 1. */
function editDistance(a: string, b: string): number {
  const d = levenshtein(a, b);
  if (d <= 1) return d;
  if (a.length === b.length) {
    // One swap of two adjacent letters: "hsu" for "hus".
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (i + 1 < a.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)) return 1;
  }
  return d;
}

const foldChar = (c: string) => (c === 'å' || c === 'ä' ? 'a' : c === 'ö' ? 'o' : c);

/** `typed` is `target` with some of its å, ä, ö written as a, o — and nothing else changed. */
function missingDiacriticsOnly(target: string, typed: string): boolean {
  return (
    target !== typed &&
    target.length === typed.length &&
    [...target].every((c, k) => typed[k] === c || typed[k] === foldChar(c))
  );
}

interface NearMiss {
  missingDiacritics: boolean;
}

/**
 * Is `input` one slip of the finger away from `target` (both normalised), and not another word?
 * See `lexicon.ts` for why han/hon, den/det, mig/dig, där/här, tre/tro, bar/bär and `äpplen`
 * for `äpplena` are not slips.
 *
 * - a space added or dropped ("till baka", "i morgon") is a slip in any answer of >= 5 letters;
 * - å, ä, ö typed as a, o — however many in the answer — is the commonest slip on a keyboard
 *   without them. A one-word answer must be >= 3 letters and the typed word must not be a word
 *   the course knows ("har" for "här"); in a longer answer the rest of the sentence settles
 *   which word was meant, so only a closed-class word ("var" for "vår") is refused;
 * - any other slip is one edit in one word; a one-word answer must be >= 5 letters — shorter
 *   words have too many neighbours — and a longer answer is judged on the word that differs;
 * - a closed-class target (pronoun, preposition, numeral...) takes only a slip of >= 5 letters
 *   that produces no known word ("tll" for "till" is fine, "dig" for "mig" is not);
 * - the typed word is never a word the course (or the common-word list) knows: that is another
 *   word, right or wrong on its own.
 */
function nearMiss(target: string, input: string): NearMiss | null {
  const tw = target.split(' ');
  const iw = input.split(' ');
  if (tw.length !== iw.length) {
    return tw.join('') === iw.join('') && target.length >= 5 ? { missingDiacritics: false } : null;
  }
  const differing = tw.map((_, i) => i).filter((i) => tw[i] !== iw[i]);
  if (differing.length === 0) return null;

  if (differing.every((i) => missingDiacriticsOnly(tw[i], iw[i]))) {
    const forgiven =
      tw.length === 1
        ? tw[0].length >= 3 && !isKnownWord(iw[0])
        : target.length >= 5 && differing.every((i) => !isClosedClass(iw[i]));
    if (forgiven) return { missingDiacritics: true };
  }

  if (editDistance(target, input) !== 1 || differing.length !== 1) return null;
  const t = tw[differing[0]];
  const i = iw[differing[0]];
  if (isKnownWord(i)) return null;
  if (isClosedClass(t) && t.length < 5) return null;
  if (tw.length === 1 ? target.length < 5 : t.length < 3 || target.length < 5) return null;
  return { missingDiacritics: false };
}

function matchesAny(input: string, answers: string[]): GradeResult {
  const spellings = answers.flatMap(acceptedSpellings);
  const normInput = normalize(input);
  if (spellings.some((s) => s.includes(PLACEHOLDER) && matchesPlaceholder(s, normInput))) return { correct: true };
  const candidates = spellings.map((s) => s.split(PLACEHOLDER).join(' ').replace(/\s+/g, ' ').trim());
  if (candidates.some((c) => normalize(c) === normInput)) return { correct: true };
  for (const c of candidates) {
    const miss = nearMiss(normalize(c), normInput);
    if (miss) return { correct: true, almost: true, spelling: c, missingDiacritics: miss.missingDiacritics };
  }
  return { correct: false };
}

export function grade(question: Question, answer: Answer): GradeResult {
  switch (question.type) {
    case 'mc':
      if (answer.kind !== 'mc') return { correct: false };
      return { correct: answer.choiceIndex === question.answer };

    case 'listen':
      if (answer.kind !== 'listen') return { correct: false };
      return { correct: answer.choiceIndex === question.answer };

    case 'type-answer': {
      if (answer.kind !== 'type-answer') return { correct: false };
      // A hint like "Det är viktigt att ___" reads as a frame to complete, so the
      // learner may type only the missing words — try them inside the frame too.
      const frames = Object.values(question.hint ?? {}).filter((h): h is string => !!h?.includes('___'));
      const results = [answer.text, ...frames.map((f) => f.replace('___', answer.text.trim()))]
        .map((text) => matchesAny(text, question.answer));
      return results.find((r) => r.correct && !r.almost) ?? results.find((r) => r.correct) ?? results[0];
    }

    case 'gap':
      if (answer.kind !== 'gap') return { correct: false };
      return matchesAny(answer.text, [...question.answer, ...question.acceptAlso]);

    case 'order':
      if (answer.kind !== 'order') return { correct: false };
      // Compared by text, not index: a sentence like "Jag har en son och en dotter" has two
      // identical "en" tokens, and either one may be placed first.
      return {
        correct:
          answer.order.length === question.answer.length &&
          answer.order.every((v, i) => sameToken(resolveChoice(question.tokens[v], 'ru'), resolveChoice(question.tokens[question.answer[i]], 'ru'))),
      };

    case 'match':
      if (answer.kind !== 'match') return { correct: false };
      // Compared by text, not index: pairs like en/ett repeat a right-hand side, and the
      // learner cannot tell which of two identical "en" buttons was meant for which word.
      return {
        correct:
          answer.pairs.length === question.pairs.length &&
          answer.pairs.every(([left, right]) => pairNativeKey(question.pairs[left]?.[1] ?? '') === pairNativeKey(question.pairs[right]?.[1] ?? '')),
      };

    case 'true-false':
      if (answer.kind !== 'true-false') return { correct: false };
      return { correct: answer.value === question.answer };
  }
}
