import { describe, expect, it } from 'vitest';
import { displayTokens, sameToken, tokenKey } from '@/quiz/orderTokens';

describe('displayTokens', () => {
  it('lower-cases the sentence-initial token when it is the only capitalised one', () => {
    expect(displayTokens(['heter', 'Jag', 'bra'], [1, 0, 2])).toEqual(['heter', 'jag', 'bra']);
  });

  it('leaves the pool alone when another token is capitalised (a name could be first)', () => {
    expect(displayTokens(['heter', 'Jag', 'Anna'], [1, 0, 2])).toEqual(['heter', 'Jag', 'Anna']);
  });

  it('leaves a capitalised token that is not the first of the answer', () => {
    expect(displayTokens(['bor', 'jag', 'Sverige', 'i'], [1, 0, 3, 2])).toEqual(['bor', 'jag', 'Sverige', 'i']);
  });

  it('leaves an acronym', () => {
    expect(displayTokens(['USA', 'ligger', 'här'], [0, 1, 2])).toEqual(['USA', 'ligger', 'här']);
  });

  it('does not touch a pool with no capitals', () => {
    const tokens = ['god', 'morgon'];
    expect(displayTokens(tokens, [0, 1])).toBe(tokens);
  });
});

describe('token comparison', () => {
  it('folds typographic punctuation and case', () => {
    expect(tokenKey('”Hej”')).toBe('"hej"');
    expect(sameToken('“Hej”', '"hej"')).toBe(true);
    expect(sameToken('—', '–')).toBe(true);
    expect(sameToken('Hej', 'Hejsan')).toBe(false);
  });
});
