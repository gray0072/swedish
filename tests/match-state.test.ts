import { describe, expect, it } from 'vitest';
import { addPair, removePair, type MatchPair } from '@/quiz/matchState';
import { grade } from '@/quiz/grading';
import type { Question } from '@/content/schema';

describe('match pairs', () => {
  it('adds a pair', () => {
    expect(addPair([], 0, 2)).toEqual([[0, 2]]);
  });

  it('frees a side that was already paired when it is paired again', () => {
    expect(addPair([[0, 2]], 1, 2)).toEqual([[1, 2]]);
    expect(addPair([[0, 2]], 0, 1)).toEqual([[0, 1]]);
  });

  it('undoes a pair from either side', () => {
    const pairs: MatchPair[] = [
      [0, 1],
      [1, 0],
    ];
    expect(removePair(pairs, 'left', 0)).toEqual([[1, 0]]);
    expect(removePair(pairs, 'right', 0)).toEqual([[0, 1]]);
  });

  it('returns the same array when the tapped side is not paired', () => {
    const pairs: MatchPair[] = [[0, 1]];
    expect(removePair(pairs, 'left', 3)).toBe(pairs);
  });

  it('a corrected set of pairs is graded only when complete', () => {
    const q: Question = {
      id: 'm',
      type: 'match',
      difficulty: 1,
      tags: [],
      generated: false,
      prompt: { ru: 'test' },
      pairs: [
        ['bil', 'car'],
        ['hus', 'house'],
      ],
    };
    // The learner paired crosswise, undid one pair, and paired it right.
    let pairs: MatchPair[] = [];
    pairs = addPair(pairs, 0, 1);
    pairs = addPair(pairs, 1, 0);
    expect(grade(q, { kind: 'match', pairs }).correct).toBe(false);
    pairs = removePair(pairs, 'left', 1);
    pairs = removePair(pairs, 'right', 1);
    expect(pairs).toEqual([]);
    pairs = addPair(pairs, 0, 0);
    pairs = addPair(pairs, 1, 1);
    expect(grade(q, { kind: 'match', pairs }).correct).toBe(true);
  });
});
