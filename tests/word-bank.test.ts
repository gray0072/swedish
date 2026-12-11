import { describe, expect, it } from 'vitest';
import { buildFiniteIndex, buildVerbRows, normalizeLemma, type WordBankSource } from '@/content/wordBank';
import { getWordBank } from '@/content/registry';
import type { VocabItem } from '@/content/schema';

const verb = (id: string, sv: string, forms: Record<string, string> | null, extra: Partial<VocabItem> = {}): VocabItem =>
  ({
    id,
    sv,
    translations: { ru: 'x', en: 'x' },
    pos: 'verb',
    forms: forms as VocabItem['forms'],
    ...extra,
  }) as VocabItem;

const source = (vocab: VocabItem, lessonId = 'sfi-a/x'): WordBankSource => ({ vocab, lessonId, lessonTitle: { en: lessonId } });

describe('normalizeLemma', () => {
  it('lower-cases and drops punctuation, notes and a leading "att"', () => {
    expect(normalizeLemma('Lyssna!')).toBe('lyssna');
    expect(normalizeLemma('DRA')).toBe('dra');
    expect(normalizeLemma('gå [om buss/tåg]')).toBe('gå');
    expect(normalizeLemma('att äta')).toBe('äta');
    expect(normalizeLemma('syfta till att...')).toBe('syfta till att');
  });
});

describe('buildVerbRows', () => {
  const komma = verb('komma', 'komma', { infinitive: 'komma', present: 'kommer', past: 'kom', supine: 'kommit' });
  const kommer = verb('kommer', 'kommer', { infinitive: 'komma', present: 'kommer', past: 'kom', supine: 'kommit' });
  const las = verb('las', 'Läs!', { infinitive: 'läsa', present: 'läser', past: 'läste', supine: 'läst', imperative: 'läs' });
  const dra = verb('dra', 'DRA', { infinitive: 'dra', present: 'drar', past: 'drog', supine: 'dragit', imperative: 'dra' });

  it('lists a verb once, under its infinitive, however many forms were entered as headwords', () => {
    const rows = buildVerbRows([source(kommer, 'sfi-a/a'), source(komma, 'sfi-b/b'), source(las), source(dra)]);
    expect(rows.map((r) => r.head)).toEqual(['komma', 'läsa', 'dra']);
    // The row points at the first lesson that teaches the verb, and shows the entry spelled like its infinitive.
    expect(rows[0].lessonId).toBe('sfi-a/a');
    expect(rows[0].vocab.sv).toBe('komma');
  });

  it('merges forms across entries (an imperative documented on only one of them)', () => {
    const plain = verb('lasa', 'läsa', { infinitive: 'läsa', present: 'läser', past: 'läste', supine: 'läst' });
    const [row] = buildVerbRows([source(plain), source(las)]);
    expect((row.vocab.forms as Record<string, string>).imperative).toBe('läs');
  });

  it('traces an entry without forms back through the finite forms of other verbs, and drops what it cannot trace', () => {
    const bo = verb('bo', 'bo', { infinitive: 'bo', present: 'bor', past: 'bodde', supine: 'bott' });
    const bor = verb('bor', 'bor', null);
    const stangs = verb('stangs', 'stängs', null);
    const rows = buildVerbRows([source(bo), source(bor), source(stangs)]);
    expect(rows.map((r) => r.head)).toEqual(['bo']);
  });

  it('never shows an imperative, an upper-case headword or punctuation as an infinitive', () => {
    const items = [komma, kommer, las, dra, verb('tryck', 'TRYCK', { infinitive: 'trycka', present: 'trycker', past: 'tryckte', supine: 'tryckt', imperative: 'tryck' })];
    for (const row of buildVerbRows(items.map((i) => source(i)))) {
      expect(row.head).toBe(row.head.toLowerCase());
      expect(row.head).not.toMatch(/[!?.]/);
    }
  });

  it('heads a row with the infinitive translation when the entry is taught as an imperative', () => {
    const upprepa = verb('upprepa', 'Upprepa!', { infinitive: 'upprepa', present: 'upprepar', past: 'upprepade', supine: 'upprepat' }, {
      translations: { ru: 'Повтори(те)!', en: 'Repeat!' },
      lemmaGloss: { ru: 'повторять', en: 'repeat' },
    });
    const [row] = buildVerbRows([source(upprepa)]);
    expect(row.vocab.translations).toEqual({ ru: 'повторять', en: 'repeat' });
  });

  it('builds the finite index from present, past, supine and imperative', () => {
    const index = buildFiniteIndex([las]);
    expect([...index.get('läs')!]).toEqual(['läsa']);
    expect([...index.get('läser')!]).toEqual(['läsa']);
  });
});

describe('the word bank', () => {
  const verbs = getWordBank().find((s) => s.key === 'verbs')!.bands.flatMap((b) => b.rows);

  it('has no imperatives, capitals or punctuation in the verb heads, and no duplicate verb', () => {
    expect(verbs.length).toBeGreaterThan(100);
    for (const row of verbs) {
      expect(row.head, row.head).toBe(normalizeLemma(row.head));
    }
    // A dictionary row translates the verb, not the classroom command it was taught as.
    for (const row of verbs) {
      expect(row.vocab.translations.en, row.head).not.toMatch(/!/);
      expect(row.vocab.translations.ru, row.head).not.toMatch(/!/);
    }
    const heads = verbs.map((r) => r.head);
    expect(new Set(heads).size).toBe(heads.length);
    for (const bad of ['lyssna!', 'läs', 'skriv', 'upprepa!', 'dra!', 'tryck', 'ringa!']) expect(heads).not.toContain(bad);
  });

  it('lists komma, bo, vara and äta once each under their infinitive', () => {
    for (const head of ['komma', 'bo', 'vara', 'äta']) expect(verbs.filter((r) => r.head === head).length, head).toBe(1);
    for (const finite of ['kommer', 'bor', 'är', 'äter']) expect(verbs.map((r) => r.head)).not.toContain(finite);
  });
});
