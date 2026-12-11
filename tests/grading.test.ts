import { afterEach, describe, expect, it } from 'vitest';
import { grade, normalizeAnswer } from '@/quiz/grading';
import { registerLexicon, resetLexicon } from '@/quiz/lexicon';
import type { Question, VocabItem } from '@/content/schema';

afterEach(resetLexicon);

function mc(overrides: Partial<Question & { type: 'mc' }> = {}): Question {
  return {
    id: 'q1',
    type: 'mc',
    difficulty: 1,
    tags: [],
    generated: false,
    prompt: { ru: 'test' },
    choices: ['a', 'b', 'c'],
    answer: 1,
    ...overrides,
  } as Question;
}

describe('grade — mc', () => {
  it('is correct when the choice index matches', () => {
    expect(grade(mc(), { kind: 'mc', choiceIndex: 1 }).correct).toBe(true);
  });
  it('is incorrect otherwise', () => {
    expect(grade(mc(), { kind: 'mc', choiceIndex: 0 }).correct).toBe(false);
  });
});

describe('grade — type-answer', () => {
  const q: Question = {
    id: 'q2',
    type: 'type-answer',
    difficulty: 1,
    tags: [],
    generated: false,
    prompt: { ru: 'test' },
    answer: ['hej'],
  };

  it('matches exact text', () => {
    expect(grade(q, { kind: 'type-answer', text: 'hej' }).correct).toBe(true);
  });
  it('is case-insensitive and trims whitespace', () => {
    expect(grade(q, { kind: 'type-answer', text: '  HEJ  ' }).correct).toBe(true);
  });
  it('accepts a near-miss (Levenshtein <= 1) of a longer word as "almost"', () => {
    const long: Question = { ...q, answer: ['hejsan'] };
    const result = grade(long, { kind: 'type-answer', text: 'hejsann' });
    expect(result.correct).toBe(true);
    expect(result.almost).toBe(true);
  });
  it('does not forgive a slip in a short word: one letter is a different word', () => {
    expect(grade(q, { kind: 'type-answer', text: 'hejj' }).correct).toBe(false);
  });
  it('rejects answers further than one edit away', () => {
    expect(grade(q, { kind: 'type-answer', text: 'xyzzy' }).correct).toBe(false);
  });
  it('treats å ä ö as real letters — a swapped diaeresis only counts as a 1-edit near-miss', () => {
    const q2: Question = { ...q, answer: ['sjö'] };
    const nearMiss = grade(q2, { kind: 'type-answer', text: 'sjo' });
    expect(nearMiss.correct).toBe(true);
    expect(nearMiss.almost).toBe(true);
    expect(grade(q2, { kind: 'type-answer', text: 'sjö' })).toEqual({ correct: true });
  });
  it('accepts just the missing words when the hint is a frame with a blank', () => {
    const framed: Question = {
      ...q,
      answer: ['Det är viktigt att laga mat.'],
      hint: { ru: 'Det är viktigt att ___', en: 'Det är viktigt att ___' },
    };
    expect(grade(framed, { kind: 'type-answer', text: 'laga mat' })).toEqual({ correct: true });
    expect(grade(framed, { kind: 'type-answer', text: 'Det är viktigt att laga mat' })).toEqual({ correct: true });
    expect(grade(framed, { kind: 'type-answer', text: 'laga' }).correct).toBe(false);
  });
});

describe('grade — "almost" is for slips of the finger, not for other words', () => {
  const typed = (answer: string, text: string) =>
    grade(
      { id: 'q', type: 'type-answer', difficulty: 1, tags: [], generated: false, prompt: { ru: 'test' }, answer: [answer] },
      { kind: 'type-answer', text },
    );
  const word = (sv: string, forms: VocabItem['forms'] = null): VocabItem => ({
    id: sv,
    sv,
    translations: { ru: sv, en: sv },
    pos: 'noun',
    forms,
  });

  it.each([
    ['han', 'hon'],
    ['hon', 'han'],
    ['den', 'det'],
    ['mig', 'dig'],
    ['där', 'här'],
    ['här', 'där'],
    ['tre', 'tro'],
    ['bär', 'bar'],
    ['bar', 'bär'],
    ['vilken', 'vilket'],
  ])('%s typed as %s is wrong, not half right', (answer, text) => {
    expect(typed(answer, text).correct).toBe(false);
  });

  it('never grades a short word almost, whatever the slip', () => {
    expect(typed('katt', 'kat').correct).toBe(false);
    expect(typed('hus', 'hu').correct).toBe(false);
  });

  it('rejects another form of the same word the course teaches: äpplen for äpplena', () => {
    registerLexicon([word('äpple', { indefSg: 'ett äpple', defSg: 'äpplet', indefPl: 'äpplen', defPl: 'äpplena' })]);
    expect(typed('äpplena', 'äpplen').correct).toBe(false);
    expect(typed('äpplen', 'äpplena').correct).toBe(false);
    expect(typed('äpplena', 'äpplena')).toEqual({ correct: true });
  });

  it('rejects a swap for another word the course teaches', () => {
    registerLexicon([word('kyckling'), word('kycklong')]);
    expect(typed('kyckling', 'kycklong').correct).toBe(false);
  });

  it('still accepts a missing å, ä, ö and says so', () => {
    const r = typed('kväll', 'kvall');
    expect(r).toEqual({ correct: true, almost: true, spelling: 'kväll', missingDiacritics: true });
    expect(typed('sjö', 'sjo').missingDiacritics).toBe(true);
  });

  it('refuses a missing diacritic that spells another word (här → har)', () => {
    expect(typed('här', 'har').correct).toBe(false);
    expect(typed('bär', 'bar').correct).toBe(false);
  });

  it('accepts a doubled, dropped or swapped letter and shows the correct spelling', () => {
    for (const text of ['tiddning', 'tidnng', 'tidnign']) {
      const r = typed('tidning', text);
      expect(r.correct, text).toBe(true);
      expect(r.almost, text).toBe(true);
      expect(r.spelling, text).toBe('tidning');
      expect(r.missingDiacritics, text).toBe(false);
    }
  });

  it('forgives every missing å, ä, ö of an answer typed on a keyboard without them', () => {
    expect(typed('smörgås', 'smorgas')).toEqual({ correct: true, almost: true, spelling: 'smörgås', missingDiacritics: true });
    expect(typed('Jag är från Ryssland', 'Jag ar fran Ryssland').missingDiacritics).toBe(true);
    expect(typed('tack så mycket', 'tack sa mycket').almost).toBe(true);
    // a closed-class target is fine when the typed form is no word: två → tva, också → ocksa
    expect(typed('två', 'tva').almost).toBe(true);
    expect(typed('också', 'ocksa').almost).toBe(true);
    // ... but not when it is: vår → var, här → har
    expect(typed('vår', 'var').correct).toBe(false);
    expect(typed('Jag är här', 'Jag är har').correct).toBe(false);
  });

  it('does not forgive an extra or wrong diacritic in an otherwise ASCII slip', () => {
    expect(typed('smörgås', 'smorgás').correct).toBe(false);
  });

  it('treats a space added or dropped as a slip: till baka, i morgon', () => {
    expect(typed('tillbaka', 'till baka')).toMatchObject({ correct: true, almost: true, spelling: 'tillbaka' });
    expect(typed('imorgon', 'i morgon').almost).toBe(true);
    expect(typed('i morgon', 'imorgon').almost).toBe(true);
  });

  it('forgives a typo into a non-word inside a long closed-class word, never a short one', () => {
    expect(typed('också', 'oksa').correct).toBe(false);
    expect(typed('eftersom', 'eftersm').almost).toBe(true);
    expect(typed('till', 'tll').correct).toBe(false);
  });

  it('judges a sentence on the one word that differs', () => {
    expect(typed('Jag heter Anna', 'Jag heter Anne').almost).toBe(true);
    expect(typed('Han är hemma', 'Hon är hemma').correct).toBe(false);
    expect(typed('Vi har tre barn', 'Vi har tro barn').correct).toBe(false);
  });
});

describe('grade — normalization of typographic punctuation', () => {
  const typed = (answer: string, text: string) =>
    grade(
      { id: 'q', type: 'type-answer', difficulty: 1, tags: [], generated: false, prompt: { ru: 'test' }, answer: [answer] },
      { kind: 'type-answer', text },
    );

  it('treats curly quotes, guillemets, dashes and the ellipsis like ASCII punctuation', () => {
    expect(typed('Jag heter Anna.', '“Jag heter Anna”')).toEqual({ correct: true });
    expect(typed('Hon sa "hej"', 'Hon sa ”hej”')).toEqual({ correct: true });
    expect(typed('Hon sa hej', '«Hon sa hej»')).toEqual({ correct: true });
    expect(typed("Det är Annas bok", 'Det är Anna’s bok')).toEqual({ correct: true });
    expect(typed('e-post', 'e–post')).toEqual({ correct: true });
    expect(typed('Jag vet inte...', 'Jag vet inte…')).toEqual({ correct: true });
    expect(typed('Ja, tack', 'Ja — tack')).toEqual({ correct: true });
  });

  it('composes a combining diaeresis and folds non-breaking spaces', () => {
    expect(typed('sjö', 'sjo\u0308')).toEqual({ correct: true });
    expect(typed('Hej då', 'Hej\u00a0då')).toEqual({ correct: true });
  });

  it('keeps å ä ö as letters', () => {
    expect(normalizeAnswer(' “Må  Ö—ä”! ')).toBe('må öä');
  });
});

describe('grade — order', () => {
  const q: Question = {
    id: 'q3',
    type: 'order',
    difficulty: 1,
    tags: [],
    generated: false,
    prompt: { ru: 'test' },
    tokens: ['heter', 'Jag', 'Anna'],
    answer: [1, 0, 2],
  };
  it('requires the exact sequence', () => {
    expect(grade(q, { kind: 'order', order: [1, 0, 2] }).correct).toBe(true);
    expect(grade(q, { kind: 'order', order: [0, 1, 2] }).correct).toBe(false);
  });
  it('lets either of two identical tokens go first', () => {
    const twin: Question = { ...q, tokens: ['en', 'dotter', 'Jag', 'och', 'har', 'son', 'en'], answer: [2, 4, 0, 5, 3, 6, 1] };
    expect(grade(twin, { kind: 'order', order: [2, 4, 6, 5, 3, 0, 1] }).correct).toBe(true);
  });
});

describe('grade — order tokens with typographic punctuation', () => {
  const order = (tokens: string[], answer: number[]): Question => ({
    id: 'o',
    type: 'order',
    difficulty: 1,
    tags: [],
    generated: false,
    prompt: { ru: 'test' },
    tokens,
    answer,
  });
  it('compares tokens ignoring quote style and case', () => {
    const q = order(['“Ja”', '"nej"', 'sa'], [0, 1, 2]);
    expect(grade(q, { kind: 'order', order: [1, 0, 2] }).correct).toBe(false);
    const twins = order(['”Ja”', '"Ja"', 'sa'], [0, 1, 2]);
    expect(grade(twins, { kind: 'order', order: [1, 0, 2] }).correct).toBe(true);
    expect(grade(order(['Jag', 'heter'], [0, 1]), { kind: 'order', order: [0, 1] }).correct).toBe(true);
  });
});

describe('grade — true-false', () => {
  const q: Question = {
    id: 'q4',
    type: 'true-false',
    difficulty: 1,
    tags: [],
    generated: false,
    prompt: { ru: 'test' },
    answer: true,
  };
  it('compares booleans', () => {
    expect(grade(q, { kind: 'true-false', value: true }).correct).toBe(true);
    expect(grade(q, { kind: 'true-false', value: false }).correct).toBe(false);
  });
});

describe('grade — match', () => {
  const q: Question = {
    id: 'q5',
    type: 'match',
    difficulty: 1,
    tags: [],
    generated: false,
    prompt: { ru: 'test' },
    pairs: [
      ['bil', 'en'],
      ['hus', 'ett'],
      ['katt', 'en'],
    ],
  };
  it('accepts either copy of a repeated right-hand side', () => {
    const pairs: Array<[number, number]> = [
      [0, 2],
      [1, 1],
      [2, 0],
    ];
    expect(grade(q, { kind: 'match', pairs }).correct).toBe(true);
  });
  it('rejects a wrong pairing', () => {
    const pairs: Array<[number, number]> = [
      [0, 1],
      [1, 0],
      [2, 2],
    ];
    expect(grade(q, { kind: 'match', pairs }).correct).toBe(false);
  });
});
