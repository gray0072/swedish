import { describe, expect, it } from 'vitest';
import { areSynonyms, buildSynonymIndex, expandGenerators } from '@/content/generators';
import { grade } from '@/quiz/grading';
import type { VocabItem } from '@/content/schema';

const vocab: VocabItem[] = [
  { id: 'hej', sv: 'hej', translations: { ru: 'привет', en: 'hi' }, pos: 'interjection', forms: null },
  { id: 'nej', sv: 'nej', translations: { ru: 'нет', en: 'no' }, pos: 'interjection', forms: null },
  { id: 'ja', sv: 'ja', translations: { ru: 'да', en: 'yes' }, pos: 'interjection', forms: null },
  { id: 'tack', sv: 'tack', translations: { ru: 'спасибо', en: 'thanks' }, pos: 'interjection', forms: null },
  {
    id: 'bok',
    sv: 'bok',
    translations: { ru: 'книга', en: 'book' },
    pos: 'noun',
    gender: 'en',
    forms: { indefSg: 'en bok', defSg: 'boken', indefPl: 'böcker', defPl: 'böckerna' },
  },
];

describe('expandGenerators', () => {
  it('expands a small vocab list into a much larger question pool', () => {
    const generators = [
      { type: 'sv-to-native-mc' as const, from: 'vocab' as const, count: 'all' as const },
      { type: 'native-to-sv-mc' as const, from: 'vocab' as const, count: 'all' as const },
      { type: 'type-answer' as const, from: 'vocab' as const, count: 'all' as const },
    ];
    const out = expandGenerators(generators, vocab, 'test');
    // 3 generators * 5 vocab items = 15 (all have >=3 distractors available)
    expect(out.length).toBe(15);
  });

  it('never reuses the correct answer as a distractor', () => {
    const out = expandGenerators(
      [{ type: 'sv-to-native-mc', from: 'vocab', count: 'all' }],
      vocab,
      'test',
    );
    for (const q of out) {
      if (q.type !== 'mc') continue;
      const correctValue = JSON.stringify(q.choices[q.answer]);
      const dupes = q.choices.filter((c) => JSON.stringify(c) === correctValue);
      expect(dupes.length).toBe(1);
    }
  });

  it('only generates article/plural questions for nouns with the right data', () => {
    const out = expandGenerators(
      [
        { type: 'article', from: 'vocab', count: 'all', filter: { pos: 'noun' } },
        { type: 'plural', from: 'vocab', count: 'all', filter: { pos: 'noun' } },
      ],
      vocab,
      'test',
    );
    // only "bok" is a noun with gender + forms
    expect(out.length).toBe(2);
  });

  it('produces question ids unique per lesson', () => {
    const out = expandGenerators(
      [{ type: 'sv-to-native-mc', from: 'vocab', count: 'all' }],
      vocab,
      'lesson-a',
    );
    const ids = new Set(out.map((q) => q.id));
    expect(ids.size).toBe(out.length);
  });

  it('accepts a word another lesson gives the same translation in typed answers', () => {
    const arbeta: VocabItem = { id: 'arbeta', sv: 'arbeta', translations: { ru: 'работать', en: 'to work' }, pos: 'verb', forms: null };
    const jobba: VocabItem = { ...arbeta, id: 'jobba', sv: 'jobba' };
    const [q] = expandGenerators(
      [{ type: 'type-answer', from: 'vocab', count: 'all' }],
      [arbeta],
      'test',
      buildSynonymIndex([arbeta, jobba]),
    );
    expect(q.type === 'type-answer' && q.answer).toEqual(['arbeta', 'jobba']);
    expect(grade(q, { kind: 'type-answer', text: 'jobba' })).toEqual({ correct: true });
  });
});

const item = (id: string, sv: string, en: string, ru: string, pos: VocabItem['pos'], extra: Partial<VocabItem> = {}): VocabItem => ({
  id,
  sv,
  translations: { en, ru },
  pos,
  forms: null,
  ...extra,
});

const choicesOf = (q: { choices: unknown[] }) => q.choices.map((c) => (typeof c === 'string' ? c : (c as { en: string }).en));

describe('areSynonyms', () => {
  it('matches the same base gloss, ignoring case, "to", articles, brackets and a plural s', () => {
    expect(areSynonyms(item('a', 'arbeta', 'to work', 'работать', 'verb'), item('b', 'jobba', 'Work (informal)', 'работать', 'verb'))).toBe(true);
    expect(areSynonyms(item('a', 'tack', 'thanks', 'a', 'interjection'), item('b', 'tacka', 'thank', 'b', 'verb'))).toBe(true);
    expect(areSynonyms(item('a', 'x', 'sorry; excuse me', 'a', 'phrase'), item('b', 'y', 'sorry', 'b', 'phrase'))).toBe(true);
  });

  it('does not match different words, nor forms told apart by a note in brackets', () => {
    expect(areSynonyms(item('a', 'hund', 'dog', 'собака', 'noun'), item('b', 'katt', 'cat', 'кошка', 'noun'))).toBe(false);
    const small = item('a', 'liten', 'small (en-word)', 'м (en)', 'adj');
    const smallNeuter = item('b', 'litet', 'small (ett-word)', 'м (ett)', 'adj');
    expect(areSynonyms(small, smallNeuter)).toBe(false);
  });

  it('honours the `synonyms` field, by id or by sv, from either side', () => {
    const a = item('a', 'förlåt', 'sorry', 'прости', 'interjection', { synonyms: ['ursakta-id'] });
    const b = item('ursakta-id', 'ursäkta', 'excuse me', 'извините', 'interjection');
    expect(areSynonyms(a, b)).toBe(true);
    expect(areSynonyms(b, a)).toBe(true);
    const c = item('c', 'tack', 'thanks', 'спасибо', 'interjection', { synonyms: ['varsågod'] });
    expect(areSynonyms(c, item('d', 'varsågod', 'here you are', 'пожалуйста', 'interjection'))).toBe(true);
  });
});

describe('distractors', () => {
  const gen = (vocab: VocabItem[], type: 'sv-to-native-mc' | 'native-to-sv-mc' | 'listen-mc', extra: VocabItem[] = []) =>
    expandGenerators([{ type, from: 'vocab', count: 'all' }], vocab, 'lesson', new Map(), extra);

  const nouns = ['hund', 'katt', 'bil', 'hus', 'bord', 'stol', 'bok', 'penna'].map((sv, i) =>
    item(sv, sv, `thing${i}`, `вещь${i}`, 'noun', { gender: 'en' }),
  );
  const verbs = ['springa', 'gå', 'äta', 'dricka'].map((sv, i) => item(sv, sv, `verb${i}`, `гл${i}`, 'verb'));
  const conj = [item('och', 'och', 'and', 'и', 'conjunction'), item('men', 'men', 'but', 'но', 'conjunction')];

  it('never puts two options with the same translation in one question', () => {
    const vocab = [
      item('t1', 'Vad är klockan?', 'What time is it?', 'Который час?', 'phrase'),
      item('t2', 'Hur mycket är klockan?', 'What time is it?', 'Сколько времени?', 'phrase'),
      item('t3', 'förlåt', 'sorry', 'простите', 'phrase'),
      item('t4', 'ursäkta', 'sorry', 'извините', 'phrase'),
      item('t5', 'tack', 'thanks', 'спасибо', 'phrase'),
      item('t6', 'varsågod', 'you are welcome', 'пожалуйста', 'phrase', { synonyms: ['tack'] }),
      item('t7', 'hej', 'hello', 'привет', 'phrase'),
      item('t8', 'adjö', 'goodbye', 'пока', 'phrase'),
      item('t9', 'god morgon', 'good morning', 'доброе утро', 'phrase'),
    ];
    for (const type of ['sv-to-native-mc', 'native-to-sv-mc'] as const) {
      for (const q of gen(vocab, type)) {
        if (q.type !== 'mc') continue;
        const shown = choicesOf(q);
        expect(new Set(shown.map((c) => c.toLowerCase())).size, q.id).toBe(shown.length);
        const lookup = new Map(vocab.map((v) => [type === 'sv-to-native-mc' ? v.translations.en : v.sv, v]));
        const picked = shown.map((c) => lookup.get(c)!);
        for (const a of picked) for (const b of picked) if (a !== b) expect(areSynonyms(a, b), `${q.id}: ${a.sv} / ${b.sv}`).toBe(false);
      }
    }
  });

  it('keeps options to one part of speech when the lesson has enough', () => {
    const vocab = [...nouns, ...verbs, ...conj];
    for (const type of ['native-to-sv-mc', 'listen-mc'] as const) {
      for (const q of gen(vocab, type)) {
        if (q.type !== 'mc' && q.type !== 'listen') continue;
        const pos = choicesOf(q).map((c) => vocab.find((v) => v.sv === c)!.pos);
        const wanted = vocab.find((v) => v.sv === choicesOf(q)[0])!.pos;
        if (wanted === 'conjunction') continue; // only two of them: the rest is borrowed on purpose
        expect(new Set(pos).size, q.id).toBe(1);
      }
    }
  });

  it('borrows from neighbouring lessons rather than mixing a noun with a verb', () => {
    const lesson = [item('springa', 'springa', 'run', 'бежать', 'verb'), ...nouns.slice(0, 3)];
    const borrowed = verbs.slice(1);
    const q = gen(lesson, 'native-to-sv-mc', borrowed).find((x) => x.id.endsWith('gen-n2sv-springa'))!;
    expect(q.type === 'mc' && q.choices.every((c) => verbs.some((v) => v.sv === c))).toBe(true);
    // Without neighbours the lesson still generates the question, mixing as a last resort.
    const alone = gen(lesson, 'native-to-sv-mc').find((x) => x.id.endsWith('gen-n2sv-springa'));
    expect(alone).toBeDefined();
  });

  it('prefers options of a similar length', () => {
    const vocab = [
      item('a', 'bil', 'car', 'машина', 'noun'),
      item('b', 'bok', 'book', 'книга', 'noun'),
      item('c', 'bio', 'cinema', 'кино', 'noun'),
      item('d', 'hus', 'house', 'дом', 'noun'),
      item('e', 'universitetsbibliotek', 'university library building', 'библиотека университета', 'noun'),
    ];
    const q = gen(vocab, 'native-to-sv-mc').find((x) => x.id.endsWith('gen-n2sv-a'))!;
    expect(q.type === 'mc' && q.choices).not.toContain('universitetsbibliotek');
  });

  it('does not repeat the same set of wrong options for every question, and is deterministic', () => {
    const vocab = Array.from({ length: 14 }, (_, i) => item(`w${i}`, `ord${'x'.repeat(i % 4)}${i}`, `thing${i}`, `вещь${i}`, 'noun'));
    const a = gen(vocab, 'native-to-sv-mc');
    const b = gen(vocab, 'native-to-sv-mc');
    expect(a).toEqual(b);
    const sets = new Set(a.map((q) => JSON.stringify(q.type === 'mc' ? q.choices.slice(1).sort() : [])));
    expect(sets.size).toBeGreaterThan(a.length / 2);
  });

  it('tags every generated question with its lemma', () => {
    const [q] = gen(nouns, 'sv-to-native-mc');
    expect(q.lemma).toBe(q.id.split('gen-sv2n-')[1]);
  });

  it('writes a borrowed sign in the case of the question it is offered in', () => {
    const base = [
      { id: 'dra', sv: 'DRA', translations: { ru: 'тянуть', en: 'pull' }, pos: 'verb', forms: null },
      { id: 'tryck', sv: 'TRYCK', translations: { ru: 'толкать', en: 'push' }, pos: 'verb', forms: null },
      { id: 'ata', sv: 'äta', translations: { ru: 'есть', en: 'eat' }, pos: 'verb', forms: null },
      { id: 'sova', sv: 'sova', translations: { ru: 'спать', en: 'sleep' }, pos: 'verb', forms: null },
      { id: 'lasa', sv: 'läsa', translations: { ru: 'читать', en: 'read' }, pos: 'verb', forms: null },
      { id: 'bo', sv: 'bo', translations: { ru: 'жить', en: 'live' }, pos: 'verb', forms: null },
    ] as VocabItem[];
    const own = base.slice(2);
    const signs = base.slice(0, 2);
    const listen = (words: VocabItem[], extra: VocabItem[]) =>
      expandGenerators([{ type: 'listen-mc', from: 'vocab', count: 'all' }], words, 'test', new Map(), extra);
    expect(listen(own, signs).length).toBeGreaterThan(0);
    expect(listen(signs, own).length).toBeGreaterThan(0);
    for (const q of listen(own, signs)) {
      if (q.type !== 'listen') throw new Error('listen expected');
      for (const choice of q.choices.map(String)) expect(choice).toBe(choice.toLowerCase());
    }
    for (const q of listen(signs, own)) {
      if (q.type !== 'listen') throw new Error('listen expected');
      for (const choice of q.choices.map(String)) expect(choice).toBe(choice.toUpperCase());
    }
  });
});
