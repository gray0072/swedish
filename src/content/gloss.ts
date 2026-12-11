import type { StudyLanguage, VocabItem } from './schema';
import { withoutNotes } from './swedishText';

/**
 * What a learner sees of a vocabulary item's translation inside a quiz.
 *
 * A translation in `vocab.json` is written for the vocabulary table and may explain itself:
 * "half past eight = 8:30 (literally "half nine" — halv always means half way TO the next hour)".
 * That is fine in a table, but in a quiz prompt or option it would hand over the Swedish word the
 * question is about. A quiz therefore shows `quizGloss` — the optional short, quiz-facing
 * translation of the item — or, when there is none, the translation with its explanatory notes cut
 * away (`stripNotes`).
 */

/** A word is a standalone token: not glued to letters, digits, apostrophes or a dot ("i.e."). */
const edges = new Map<string, RegExp>();
const edge = (word: string) => {
  let re = edges.get(word);
  if (!re) {
    re = new RegExp(`(?<![\\p{L}\\p{N}.'’-])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}.'’-])`, 'u');
    edges.set(word, re);
  }
  return re;
};

/** A marker that starts an example or an explanation: everything after it is a note. */
const TAIL_MARKERS = /\s*(?:,\s*)?(?:(?<!\p{L})(?:e\.\s?g\.|напр\.|например(?!\p{L})|i\.e\.)|=)/iu;

/** The parts of a translation that are notes, not the translation itself. */
export function noteSegments(translation: string): string[] {
  const segments = [...translation.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  const tail = translation.replace(/\([^)]*\)/g, ' ').search(TAIL_MARKERS);
  if (tail >= 0) segments.push(translation.replace(/\([^)]*\)/g, ' ').slice(tail));
  return segments;
}

/** The Swedish an item consists of: its headword, each word of it, and every form it has. */
const ownCache = new WeakMap<VocabItem, string[]>();
function ownSwedish(item: VocabItem): string[] {
  let names = ownCache.get(item);
  if (!names) ownCache.set(item, (names = computeOwnSwedish(item)));
  return names;
}
function computeOwnSwedish(item: VocabItem): string[] {
  const head = withoutNotes(item.sv).replace(/[!?.]+$/, '').toLowerCase();
  const forms = item.forms ? Object.values(item.forms as Record<string, string | undefined>) : [];
  const names = new Set<string>([head]);
  for (const form of forms) {
    if (typeof form !== 'string') continue;
    const bare = form.toLowerCase().replace(/^(en|ett|att)\s+/, '').replace(/[!?.]+$/, '').trim();
    if (bare) names.add(bare);
  }
  // Single words of a headword, so "halv" in a note on "halv nio" counts — unless the word is so
  // short that it could be anything ("i", "på").
  for (const word of head.split(/\s+/)) if (word.length >= 3) names.add(word);
  return [...names];
}

/** The own Swedish of `item` that a piece of text repeats, or null. */
function repeatsOwnSwedish(item: VocabItem, text: string): string | null {
  for (const name of ownSwedish(item)) {
    // A one- or two-letter headword needs company: "i" inside "kvart i nio", not any "i".
    if (name.length <= 2 && !/\p{Ll}{3,}\s+\p{Ll}{1,2}\s+\p{Ll}{3,}/u.test(text)) continue;
    // The cheap test first: nearly every note is about something else, and a regex is not cheap.
    if (text.toLowerCase().includes(name) && edge(name).test(text)) return name;
  }
  return null;
}

/**
 * The Swedish word or form of the item that a note of its translation repeats — "halv nio",
 * "kvart i nio" — or null. A note that does this gives the answer away in a quiz.
 * Only case-matching, standalone text counts, so the English pronoun "I" is not the Swedish "i".
 */
export function leakedSwedish(item: VocabItem, translation: string): string | null {
  for (const segment of noteSegments(translation)) {
    const leak = repeatsOwnSwedish(item, segment);
    if (leak) return leak;
  }
  return null;
}

/** The Swedish of the item left in a text shown as it is (a `quizGloss`, a prompt): any occurrence counts. */
export function ownSwedishIn(item: VocabItem, text: string): string | null {
  return repeatsOwnSwedish(item, text);
}

/**
 * The translation without its notes: parentheses that explain, quote Swedish or repeat the item's
 * own word, and "e.g." / "=" tails.
 */
export function stripNotes(translation: string, item?: VocabItem): string {
  const isExplanation = (note: string) =>
    /=/.test(note) ||
    /[:—–]/.test(note) ||
    /(?<!\p{L})(?:e\.\s?g\.|напр\.|literally|буквально)|"[^"]*"|«[^»]*»/iu.test(note) ||
    (item !== undefined && repeatsOwnSwedish(item, note) !== null);
  let out = translation.replace(/\s*\(([^)]*)\)/g, (whole, note: string) => (isExplanation(note) ? '' : whole));
  const tail = out.search(TAIL_MARKERS);
  if (tail > 0) out = out.slice(0, tail);
  out = out.replace(/\s{2,}/g, ' ').replace(/[\s,;:]+$/, '').trim();
  return out || translation.trim();
}

// Asked thousands of times per lesson while option sets are built, so it is worked out once per item.
const glossCache = new WeakMap<VocabItem, Partial<Record<StudyLanguage, string>>>();

/** What a quiz shows for a vocabulary item in one study language. */
export function quizGloss(item: VocabItem, lang: StudyLanguage): string {
  let perLang = glossCache.get(item);
  if (!perLang) glossCache.set(item, (perLang = {}));
  let gloss = perLang[lang];
  if (gloss === undefined) {
    const own = item.quizGloss?.[lang]?.trim();
    gloss = perLang[lang] = own || stripNotes(item.translations[lang], item);
  }
  return gloss;
}

/**
 * What is wrong with an item's quiz-facing text, one message per problem — `npm run validate` fails
 * on any. A note of a translation that repeats the item's own Swedish needs a short `quizGloss` in
 * that language, and a `quizGloss` must not repeat it either.
 */
export function glossProblems(item: VocabItem): string[] {
  const problems: string[] = [];
  for (const lang of ['en', 'ru'] as const) {
    const gloss = item.quizGloss?.[lang];
    const inGloss = gloss !== undefined ? ownSwedishIn(item, gloss) : null;
    if (inGloss) problems.push(`quizGloss.${lang} "${gloss}" repeats the item's own Swedish "${inGloss}"`);
    const leak = leakedSwedish(item, item.translations[lang]);
    if (leak && !gloss) {
      problems.push(
        `translations.${lang} repeats the item's own Swedish ("${leak}") and would give the answer away in a quiz; add a short quizGloss.${lang} or drop the note`,
      );
    }
  }
  return problems;
}
