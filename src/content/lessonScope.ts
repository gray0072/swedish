import type { VerbFormTarget } from './schema';

/**
 * What a lesson's generated questions may ask, by the level the lesson sits on. A vocabulary
 * lesson in course A ("the alphabet", "telling the time") must not quiz "äta in the supine": the
 * learner has not met the supine yet, and the question is about grammar the lesson is not about.
 */
export interface LessonScope {
  /** The lesson's first level, e.g. "sfi-a", "sfi-c", "sva-grund-2". */
  level: string;
  tags: string[];
}

/** Tags of lessons whose own topic is verb tenses: they may quiz every tense their level has met. */
export const TENSE_TOPIC_TAGS = ['tense', 'tenses', 'present-tense', 'past-tense', 'preterite', 'verb-groups'];

/** Tags of lessons about the passive, which alone may quiz the passive form. */
export const PASSIVE_TOPIC_TAGS = ['passive', 'passive-voice'];

/** Tags of lessons about the imperative, which alone may quiz the imperative form. */
export const IMPERATIVE_TOPIC_TAGS = ['imperative'];

export const isTenseLesson = (scope: LessonScope) => scope.tags.some((t) => TENSE_TOPIC_TAGS.includes(t));

/**
 * The tenses a lesson's `verb-form` generator may ask, whatever the lesson's `questions.json` lists:
 *
 * | level   | vocabulary lesson       | tense lesson                |
 * |---------|-------------------------|-----------------------------|
 * | sfi-a   | none                    | present                     |
 * | sfi-b   | present                 | present, past               |
 * | sfi-c   | present, past           | present, past, supine       |
 * | sfi-d, sva-grund-* | all three    | all three                   |
 *
 * `passive` is allowed only in a lesson tagged `passive` / `passive-voice`, `imperative` only in one tagged `imperative`.
 */
export function allowedVerbTargets(scope: LessonScope): VerbFormTarget[] {
  const tense = isTenseLesson(scope);
  let base: VerbFormTarget[];
  switch (scope.level) {
    case 'sfi-a':
      base = tense ? ['present'] : [];
      break;
    case 'sfi-b':
      base = tense ? ['present', 'past'] : ['present'];
      break;
    case 'sfi-c':
      base = tense ? ['present', 'past', 'supine'] : ['present', 'past'];
      break;
    default:
      base = ['present', 'past', 'supine'];
  }
  if (scope.tags.some((t) => PASSIVE_TOPIC_TAGS.includes(t))) base = [...base, 'passive'];
  if (scope.tags.some((t) => IMPERATIVE_TOPIC_TAGS.includes(t))) base = [...base, 'imperative'];
  return base;
}
