import { describe, expect, it } from 'vitest';
import { correctOptionIsLongest, longestOptionGiveaways } from '@/content/mcBias';
import type { Question } from '@/content/schema';

const mc = (id: string, choices: Array<string | { en: string; ru: string }>, answer: number, generated = false): Question => ({
  id,
  type: 'mc',
  difficulty: 1,
  tags: [],
  generated,
  prompt: { en: id },
  choices,
  answer,
});

describe('correctOptionIsLongest', () => {
  it('flags a right option more than 40% longer than every other', () => {
    expect(correctOptionIsLongest(mc('a', ['Yes', 'No', 'It is a very long right answer'], 2) as never)).toBe(true);
  });

  it('does not flag a margin of 40% or less, a tie, or a longest wrong option', () => {
    expect(correctOptionIsLongest(mc('a', ['abcde', 'abcdefg', 'abcdefghi'], 2) as never)).toBe(false);
    expect(correctOptionIsLongest(mc('b', ['abcde', 'abcde'], 0) as never)).toBe(false);
    expect(correctOptionIsLongest(mc('c', ['short', 'a much longer wrong option', 'mid'], 0) as never)).toBe(false);
  });

  it('measures the English text of a translation choice', () => {
    const q = mc('d', [{ en: 'a long long translation', ru: 'x' }, { en: 'no', ru: 'очень длинный перевод' }], 0);
    expect(correctOptionIsLongest(q as never)).toBe(true);
  });
});

describe('longestOptionGiveaways', () => {
  it('lists handwritten multiple-choice questions only', () => {
    const questions = [
      mc('a', ['Yes', 'No', 'It is a very long right answer'], 2),
      mc('b', ['Yes', 'No', 'It is a very long right answer'], 2, true),
      mc('c', ['one', 'two', 'six'], 0),
    ];
    expect(longestOptionGiveaways(questions)).toEqual(['a']);
  });
});
