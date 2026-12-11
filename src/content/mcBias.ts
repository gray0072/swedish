import type { Question } from './schema';
import { resolveChoice } from './schema';

/** How much longer the right option must be than the longest wrong one to count as a giveaway. */
export const LONGEST_OPTION_MARGIN = 0.4;

type ChoiceQuestion = Extract<Question, { type: 'mc' | 'listen' }>;

/**
 * "The longest option is the right one" is the oldest multiple-choice tell, and shuffling the
 * order cannot hide it. True when the right option is strictly longer than every other by more
 * than `margin` (40% by default) — measured on the English text of a translation choice.
 * Content reports it as a warning (`npm run validate`); fixing it is an authoring job.
 */
export function correctOptionIsLongest(question: ChoiceQuestion, margin = LONGEST_OPTION_MARGIN): boolean {
  const lengths = question.choices.map((c) => resolveChoice(c, 'en').trim().length);
  const correct = lengths[question.answer];
  const wrong = lengths.filter((_, i) => i !== question.answer);
  if (correct === undefined || wrong.length === 0) return false;
  return correct > Math.max(...wrong) * (1 + margin);
}

/** The handwritten multiple-choice questions whose right option gives itself away by length. */
export function longestOptionGiveaways(questions: Question[], margin = LONGEST_OPTION_MARGIN): string[] {
  return questions
    .filter((q): q is ChoiceQuestion => q.type === 'mc' && !q.generated)
    .filter((q) => correctOptionIsLongest(q, margin))
    .map((q) => q.id);
}
