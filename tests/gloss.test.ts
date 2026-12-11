import { describe, expect, it } from 'vitest';
import { glossProblems, leakedSwedish, quizGloss, stripNotes } from '@/content/gloss';
import { expandGenerators } from '@/content/generators';
import type { VocabItem } from '@/content/schema';

const item = (id: string, sv: string, en: string, ru: string, pos: VocabItem['pos'] = 'phrase', extra: Partial<VocabItem> = {}): VocabItem =>
  ({ id, sv, translations: { en, ru }, pos, forms: null, ...extra }) as VocabItem;

const halvNio = item('halv-nio', 'halv nio', 'half past eight = 8:30 (literally "half nine" — halv always means half way TO the next hour)', 'половина девятого = 8:30');
const kvartI = item('kvart-i', 'kvart i', 'quarter to, e.g. kvart i nio = 8:45', 'без четверти, напр. kvart i nio = 8:45');
const halv = item('halv', 'halv', 'half (points to the NEXT hour: halv nio = 8:30)', 'половина (перед СЛЕДУЮЩИМ часом: halv nio = 8:30)', 'adj', {
  forms: { positive: 'halv', neuter: 'halvt', plural: 'halva', comparative: 'halvare', superlative: 'halvast' },
});

describe('leakedSwedish', () => {
  it('finds the item\'s own Swedish in a note, after "=", "e.g." or in brackets', () => {
    expect(leakedSwedish(halvNio, halvNio.translations.en)).toBe('halv');
    expect(leakedSwedish(kvartI, kvartI.translations.en)).toBe('kvart i');
    expect(leakedSwedish(kvartI, kvartI.translations.ru)).toBe('kvart i');
    expect(leakedSwedish(halv, halv.translations.en)).toBe('halv');
  });

  it('finds a form of the item, not only its headword', () => {
    const vore = item('vore', 'vore', 'would be (subjunctive of vara)', 'был бы', 'verb', {
      forms: { infinitive: 'vara', present: 'är', past: 'var', supine: 'varit' },
    });
    expect(leakedSwedish(vore, vore.translations.en)).toBe('vara');
  });

  it('leaves plain translations, English "I" and notes without the item\'s Swedish alone', () => {
    expect(leakedSwedish(item('i', 'i', 'in (of a place)', 'в'), 'in (of a place)')).toBeNull();
    expect(leakedSwedish(item('i', 'i', 'in, i.e. inside', 'в'), 'in, i.e. inside')).toBeNull();
    expect(leakedSwedish(item('jag', 'jag', 'I', 'я'), 'I (the speaker)')).toBeNull();
    expect(leakedSwedish(item('stor', 'stor', 'big (en-word)', 'большой'), 'big (en-word)')).toBeNull();
  });
});

describe('quizGloss', () => {
  it('prefers the authored short gloss', () => {
    const own = { ...halvNio, quizGloss: { en: 'half past eight (8:30)' } };
    expect(quizGloss(own, 'en')).toBe('half past eight (8:30)');
    // the other language falls back to the stripped translation
    expect(quizGloss(own, 'ru')).toBe('половина девятого');
  });

  it('falls back to the translation without notes after "=", "e.g." and explanatory brackets', () => {
    expect(quizGloss(halvNio, 'en')).toBe('half past eight');
    expect(quizGloss(kvartI, 'en')).toBe('quarter to');
    expect(quizGloss(halv, 'en')).toBe('half');
    expect(stripNotes('to (minutes before the next hour, e.g. kvart i nio)')).toBe('to');
  });

  it('keeps a note that tells two words apart', () => {
    expect(quizGloss(item('min', 'min', 'my (before an en-word)', 'мой (перед en-словом)', 'pron'), 'en')).toBe('my (before an en-word)');
  });
});

describe('glossProblems (the validator rule)', () => {
  it('fails a leaking translation without a quizGloss, and passes it once there is one', () => {
    expect(glossProblems(halvNio).length).toBeGreaterThan(0);
    expect(glossProblems({ ...halvNio, quizGloss: { en: 'half past eight (8:30)', ru: 'половина девятого (8:30)' } })).toEqual([]);
  });

  it('fails a quizGloss that repeats the item\'s own Swedish', () => {
    const bad = { ...halv, quizGloss: { en: 'half (as in halv nio)', ru: 'половина' } };
    expect(glossProblems(bad).some((p) => p.includes('quizGloss.en'))).toBe(true);
  });

  it('passes an ordinary item', () => {
    expect(glossProblems(item('hund', 'hund', 'dog', 'собака', 'noun'))).toEqual([]);
  });
});

describe('generators show the quiz gloss, never the explanation', () => {
  const others = ['halv', 'kvart över', 'fem över', 'tio i', 'precis'].map((sv, i) => item(`o${i}`, sv, `word${i}`, `слово${i}`));
  const vocab = [halvNio, kvartI, ...others];
  const questions = expandGenerators(
    [
      { type: 'sv-to-native-mc', from: 'vocab', count: 'all' },
      { type: 'native-to-sv-mc', from: 'vocab', count: 'all' },
      { type: 'type-answer', from: 'vocab', count: 'all' },
    ],
    vocab,
    'clock',
  );

  it('puts no "=", "e.g." or note in a prompt or an option', () => {
    const texts = questions.flatMap((q) => {
      const parts = [q.prompt.en ?? '', q.prompt.ru ?? ''];
      if (q.type === 'mc') for (const c of q.choices) parts.push(typeof c === 'string' ? '' : `${c.en} ${c.ru}`);
      return parts;
    });
    expect(texts.join('\n')).not.toMatch(/=|e\.g\.|напр\.|literally/);
  });

  it('asks for the Swedish by the short gloss', () => {
    const q = questions.find((x) => x.id === 'clock/gen-type-halv-nio')!;
    expect(q.prompt.en).toBe('Type in Swedish: "half past eight"');
  });
});
