import { beforeAll, describe, expect, it } from 'vitest';
import { ambiguousOptionPairs } from '@/content/optionChecks';
import { buildSynonymIndex, expandGenerators } from '@/content/generators';
import { getAllLessons } from '@/content/registry';
import type { Question, VocabItem } from '@/content/schema';

const item = (id: string, sv: string, en: string, ru: string, extra: Partial<VocabItem> = {}): VocabItem =>
  ({ id, sv, translations: { en, ru }, pos: 'phrase', forms: null, ...extra }) as VocabItem;

const mc = (id: string, choices: unknown[], answer = 0): Question =>
  ({ id, type: 'mc', difficulty: 1, tags: [], generated: true, prompt: { en: id }, choices, answer }) as Question;

describe('ambiguousOptionPairs', () => {
  const vadAr = item('vad', 'Vad är klockan?', 'What time is it?', 'Который час?');
  const hurMycket = item('hur', 'Hur mycket är klockan?', 'What time is it?', 'Сколько времени?');
  const forlat = item('forlat', 'förlåt', 'sorry (asking forgiveness)', 'извини(те), прости(те)', { synonyms: ['ursäkta'] });
  const ursakta = item('ursakta', 'ursäkta', 'excuse me', 'извини(те) (чтобы обратиться или пройти)');
  const vocab = [vadAr, hurMycket, forlat, ursakta];

  it('flags two options with the same translation as the right one', () => {
    const q = mc('q', [{ en: 'What time is it?', ru: 'Который час?' }, { en: 'What time is it?', ru: 'Сколько времени?' }]);
    expect(ambiguousOptionPairs([q], vocab).map((p) => p.reason)).toEqual(['same-text']);
  });

  it('flags a wrong option that is a synonym of the right one (a shared gloss or an author link)', () => {
    const asked = mc('q', ['Vad är klockan?', 'Hur mycket är klockan?']);
    expect(ambiguousOptionPairs([asked], vocab)).toHaveLength(1);
    const linked = mc('q2', ['förlåt', 'ursäkta']);
    expect(ambiguousOptionPairs([linked], vocab)).toHaveLength(1);
  });

  it('leaves unrelated options and two wrong options alone', () => {
    const hej = item('hej', 'hej', 'hello', 'привет');
    expect(ambiguousOptionPairs([mc('q', ['hej', 'förlåt', 'ursäkta'])], [...vocab, hej])).toEqual([]);
  });

  it('never lets a generator offer förlåt next to ursäkta, or the two ways to ask the time together', () => {
    const filler = ['tack', 'hej', 'adjö', 'ja', 'nej'].map((sv, i) => item(`f${i}`, sv, `filler${i}`, `филлер${i}`));
    const all = [...vocab, ...filler];
    buildSynonymIndex(all);
    const out = expandGenerators(
      [
        { type: 'sv-to-native-mc', from: 'vocab', count: 'all' },
        { type: 'native-to-sv-mc', from: 'vocab', count: 'all' },
        { type: 'listen-mc', from: 'vocab', count: 'all' },
      ],
      all,
      'l',
    );
    expect(ambiguousOptionPairs(out, all)).toEqual([]);
    for (const q of out) {
      if (q.type !== 'mc' && q.type !== 'listen') continue;
      const shown = q.choices.map((c) => (typeof c === 'string' ? c : c.en));
      expect(shown.includes('förlåt') && shown.includes('ursäkta'), q.id).toBe(false);
      expect(shown.includes('Vad är klockan?') && shown.includes('Hur mycket är klockan?'), q.id).toBe(false);
    }
  });
});

describe('the course', () => {
  // Building the registry parses every lesson once; give it room.
  beforeAll(() => {
    getAllLessons();
  }, 120_000);

  it('has no question with two options that are both right', { timeout: 120_000 }, () => {
    const lessons = getAllLessons();
    const levelWords = new Map<string, Map<string, VocabItem[]>>();
    for (const l of lessons) {
      const level = l.meta.levels[0];
      if (!levelWords.has(level)) levelWords.set(level, new Map());
      levelWords.get(level)!.set(l.meta.id, l.vocab);
    }
    const byLevel = (level: string, key: string) => [...levelWords.get(level)!].filter(([id]) => id !== key).flatMap(([, v]) => v);
    const found: string[] = [];
    for (const lesson of lessons) {
      const pairs = ambiguousOptionPairs(lesson.pool, lesson.vocab, byLevel(lesson.meta.levels[0], lesson.meta.id));
      found.push(...pairs.map((p) => `${p.questionId}: ${p.a} | ${p.b} (${p.reason})`));
    }
    expect(found).toEqual([]);
  });

  it('keeps förlåt, ursäkta and the two ways to ask the time apart in their lessons', () => {
    for (const id of ['sfi-a/everyday-politeness', 'sfi-a/clock']) {
      const lesson = getAllLessons().find((l) => l.meta.id === id)!;
      for (const q of lesson.pool) {
        if (q.type !== 'mc' && q.type !== 'listen') continue;
        const shown = q.choices.map((c) => (typeof c === 'string' ? c : c.en));
        expect(shown.includes('förlåt') && shown.includes('ursäkta'), q.id).toBe(false);
        expect(shown.includes('Vad är klockan?') && shown.includes('Hur mycket är klockan?'), q.id).toBe(false);
        expect(shown.filter((c) => c === 'What time is it?').length, q.id).toBeLessThan(2);
      }
    }
  });
});
