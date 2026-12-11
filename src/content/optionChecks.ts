import type { Question, VocabItem } from './schema';
import { resolveChoice } from './schema';
import { areLinked, areSynonyms, readsTheSame } from './generators';
import { quizGloss } from './gloss';
import { withoutNotes } from './swedishText';

type ChoiceQuestion = Extract<Question, { type: 'mc' | 'listen' }>;

export interface AmbiguousPair {
  questionId: string;
  a: string;
  b: string;
  reason: 'same-text' | 'synonyms';
}

// Notes in brackets and punctuation stay: "my (before an en-word)" and "my (before an ett-word)", or
// a statement and the question it turns into, are told apart on purpose.
const norm = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Vocabulary items a choice may stand for: a Swedish string by its spelling, a translation by its
 * quiz gloss. The lesson's own words come first; a neighbouring lesson's word with the same
 * spelling (another meaning of "lång") only stands in when the lesson has none.
 */
function candidates(choice: unknown, own: VocabItem[], extra: VocabItem[]): VocabItem[] {
  const match = (v: VocabItem) => {
    if (typeof choice === 'string') return withoutNotes(v.sv).toLowerCase() === withoutNotes(choice).toLowerCase();
    return (
      norm(quizGloss(v, 'en')) === norm(resolveChoice(choice, 'en')) &&
      norm(quizGloss(v, 'ru')) === norm(resolveChoice(choice, 'ru'))
    );
  };
  const mine = own.filter(match);
  return mine.length > 0 ? mine : extra.filter(match);
}

/**
 * Option sets in which a wrong option is also right in the eyes of a learner: their texts are the
 * same once case, punctuation and notes in brackets are ignored, or they stand for vocabulary
 * items that mean the same ("What time is it?" asked two ways, förlåt / ursäkta) — by a shared
 * base gloss (generated questions) or an author's `synonyms` link (any question). `vocab` is the
 * lesson's words, `extraVocab` the neighbours' that an option set may borrow.
 */
export function ambiguousOptionPairs(
  questions: Question[],
  vocab: VocabItem[],
  /** Neighbouring lessons' words, which a generated option set may borrow. */
  extraVocab: VocabItem[] = [],
): AmbiguousPair[] {
  const out: AmbiguousPair[] = [];
  for (const q of questions) {
    if (q.type !== 'mc' && q.type !== 'listen') continue;
    const choices = (q as ChoiceQuestion).choices;
    const shown = choices.map((c) => resolveChoice(c, 'en'));
    const shownRu = choices.map((c) => resolveChoice(c, 'ru'));
    const found = choices.map((c) => candidates(c, vocab, extraVocab));
    // Only the right option matters: two wrong options that mean the same do no harm.
    const right = (q as ChoiceQuestion).answer;
    for (let i = 0; i < choices.length; i += 1) {
      for (let j = 0; j < choices.length; j += 1) {
        if (i !== right || j === right) continue;
        // A Swedish option is compared as written: "jag bor i Malmö." and "Jag bor i Malmö" differ on purpose.
        const same =
          typeof choices[i] === 'string' && typeof choices[j] === 'string'
            ? choices[i] === choices[j]
            : norm(shown[i]) === norm(shown[j]) || norm(shownRu[i]) === norm(shownRu[j]);
        // A handwritten question may ask for one of two related words on purpose ("den" or "det"?), so
        // only a link the author wrote counts there; generated option sets are drawn from the vocabulary
        // and must not hold two words with a shared meaning.
        const synonyms = found[i].some((a) =>
          found[j].some((b) => a !== b && (areLinked(a, b) || (q.generated && (areSynonyms(a, b) || readsTheSame(a, b))))),
        );
        if (same || synonyms) out.push({ questionId: q.id, a: shown[i], b: shown[j], reason: same ? 'same-text' : 'synonyms' });
      }
    }
  }
  return out;
}
