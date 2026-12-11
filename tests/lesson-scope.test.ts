import { beforeAll, describe, expect, it } from 'vitest';
import { allowedVerbTargets } from '@/content/lessonScope';
import { expandGenerators } from '@/content/generators';
import { getAllLessons } from '@/content/registry';
import type { VocabItem } from '@/content/schema';

const verbs: VocabItem[] = [
  { id: 'ata', sv: 'äta', translations: { en: 'to eat', ru: 'есть' }, pos: 'verb', forms: { infinitive: 'äta', present: 'äter', past: 'åt', supine: 'ätit', imperative: 'ät', passive: 'äts' } },
  { id: 'ga', sv: 'gå', translations: { en: 'to go', ru: 'идти' }, pos: 'verb', forms: { infinitive: 'gå', present: 'går', past: 'gick', supine: 'gått' } },
] as VocabItem[];

const targetsOf = (level: string, tags: string[], targets?: Array<'present' | 'past' | 'supine' | 'passive' | 'imperative'>) =>
  expandGenerators([{ type: 'verb-form', from: 'vocab', count: 'all', targets }], verbs, `${level}/x`, new Map(), [], { level, tags })
    .map((q) => q.tags[2])
    .filter((t, i, all) => all.indexOf(t) === i);

describe('allowedVerbTargets', () => {
  it('asks no verb forms in a course A vocabulary lesson, only the present in an A tense lesson', () => {
    expect(allowedVerbTargets({ level: 'sfi-a', tags: ['alphabet'] })).toEqual([]);
    expect(allowedVerbTargets({ level: 'sfi-a', tags: ['verbs', 'present-tense'] })).toEqual(['present']);
  });

  it('grows with the level, and lets a tense lesson go one step further', () => {
    expect(allowedVerbTargets({ level: 'sfi-b', tags: ['cooking'] })).toEqual(['present']);
    expect(allowedVerbTargets({ level: 'sfi-b', tags: ['past-tense'] })).toEqual(['present', 'past']);
    expect(allowedVerbTargets({ level: 'sfi-c', tags: ['health'] })).toEqual(['present', 'past']);
    expect(allowedVerbTargets({ level: 'sfi-c', tags: ['past-tense'] })).toEqual(['present', 'past', 'supine']);
    expect(allowedVerbTargets({ level: 'sva-grund-2', tags: [] })).toEqual(['present', 'past', 'supine']);
  });

  it('allows the passive and the imperative only in lessons about them', () => {
    expect(allowedVerbTargets({ level: 'sva-grund-2', tags: ['passive-voice'] })).toContain('passive');
    expect(allowedVerbTargets({ level: 'sva-grund-2', tags: [] })).not.toContain('passive');
    expect(allowedVerbTargets({ level: 'sfi-d', tags: ['imperative'] })).toContain('imperative');
  });
});

describe('verb-form generator under a scope', () => {
  it('drops "äta in the past tense" and "in the supine" from a course A lesson', () => {
    expect(targetsOf('sfi-a', ['alphabet'])).toEqual([]);
    expect(targetsOf('sfi-b', ['cooking'])).toEqual(['present']);
  });

  it('keeps what the lesson is about, and asks nothing the author did not list', () => {
    expect(targetsOf('sfi-c', ['past-tense'], ['past'])).toEqual(['past']);
    expect(targetsOf('sfi-c', ['past-tense'], ['past', 'passive'])).toEqual(['past']);
    expect(targetsOf('sva-grund-2', ['passive-voice'], ['passive'])).toEqual(['passive']);
  });

  it('holds nothing back without a scope', () => {
    const all = expandGenerators([{ type: 'verb-form', from: 'vocab', count: 'all' }], verbs, 'x');
    expect(all.length).toBe(6);
  });
});

describe('the course', () => {
  // Building the registry parses every lesson once; give it room.
  beforeAll(() => {
    getAllLessons();
  }, 120_000);

  it('has no past or supine verb-form question in a course A lesson, nor a supine one in course B', () => {
    for (const lesson of getAllLessons()) {
      const level = lesson.meta.levels[0];
      for (const q of lesson.pool) {
        if (!q.tags.includes('verb-form')) continue;
        if (level === 'sfi-a') expect(q.tags, q.id).toContain('present');
        if (level === 'sfi-b') expect(q.tags, q.id).not.toContain('supine');
      }
    }
  });

  it('asks the lesson\'s own tense in the topic lessons', () => {
    const tagsOf = (id: string) => getAllLessons().find((l) => l.meta.id === id)!.pool.filter((q) => q.tags.includes('verb-form')).map((q) => q.tags[2]);
    expect(new Set(tagsOf('sfi-c/preterite-four-groups'))).toEqual(new Set(['past']));
    expect(new Set(tagsOf('sfi-b/present-tense'))).toEqual(new Set(['present']));
    expect(new Set(tagsOf('sva-grund-2/passive-voice'))).toEqual(new Set(['passive']));
    expect(getAllLessons().find((l) => l.meta.id === 'sfi-a/alphabet')!.pool.some((q) => q.tags.includes('verb-form'))).toBe(false);
  });
});

describe('generator count, filter and adjective-form', () => {
  const vocab = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, sv: `ord${i}`, translations: { en: `word${i}`, ru: `слово${i}` }, pos: 'noun', gender: 'en', forms: null }) as VocabItem);

  it('keeps at most `count` questions of a generator, the same ones every time', () => {
    const run = () => expandGenerators([{ type: 'type-answer', from: 'vocab', count: 3 }], vocab, 'l').map((q) => q.id);
    expect(run()).toHaveLength(3);
    expect(run()).toEqual(run());
  });

  it('skips vocabulary ids listed in filter.exclude', () => {
    const out = expandGenerators([{ type: 'type-answer', from: 'vocab', count: 'all', filter: { exclude: ['a', 'b'] } }], vocab, 'l');
    expect(out.map((q) => q.lemma)).toEqual(['ord2', 'ord3', 'ord4', 'ord5']);
  });

  it('asks agreement forms of adjectives', () => {
    const stor = { id: 'stor', sv: 'stor', translations: { en: 'big', ru: 'большой' }, pos: 'adj', forms: { positive: 'stor', neuter: 'stort', plural: 'stora', comparative: 'större', superlative: 'störst' } } as VocabItem;
    const out = expandGenerators([{ type: 'adjective-form', from: 'vocab', count: 'all', targets: ['neuter', 'comparative'] }], [stor], 'l');
    expect(out.map((q) => (q.type === 'type-answer' ? q.answer[0] : ''))).toEqual(['stort', 'större']);
  });
});
