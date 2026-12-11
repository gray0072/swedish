import type { LessonMeta, Question, QuestionsFile, VocabItem } from './schema';
import { expandGenerators, type SynonymIndex } from './generators';

/** Words of the other lessons of the same level — where an option set borrows when a lesson is short of one kind. */
export function levelVocabOf(vocabByKey: Map<string, VocabItem[]>, key: string): VocabItem[] {
  const level = key.split('/')[0];
  return [...vocabByKey].filter(([k]) => k !== key && k.split('/')[0] === level).flatMap(([, v]) => v);
}

/**
 * A lesson's question pool: its handwritten questions (ids namespaced `<level>/<slug>/<local>`)
 * followed by everything its generators expand from the vocabulary. The app's loader and
 * `npm run validate` both build it here, so what is validated is what a learner gets.
 */
export function buildLessonPool(
  meta: Pick<LessonMeta, 'id' | 'levels' | 'tags'>,
  questions: QuestionsFile,
  vocab: VocabItem[],
  synonyms: SynonymIndex,
  extraVocab: VocabItem[],
): { authored: Question[]; generated: Question[]; pool: Question[] } {
  const generated = expandGenerators(questions.generators, vocab, meta.id, synonyms, extraVocab, {
    level: meta.levels[0],
    tags: meta.tags,
  });
  const authored = questions.items.map((q) => ({ ...q, id: `${meta.id}/${q.id}` }));
  return { authored, generated, pool: [...authored, ...generated] };
}
