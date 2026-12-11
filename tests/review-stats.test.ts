import { describe, expect, it } from 'vitest';
import { LEARNED_BOX } from '@/srs/scheduler';
import { countLearned, countSeen, describeDueIn, nextReviewOf, overallAccuracy } from '@/srs/stats';

const NOW = new Date(2026, 11, 11, 14, 0, 0);
const at = (hoursFromNow: number) => new Date(NOW.getTime() + hoursFromNow * 3_600_000).toISOString();
const item = (box: number, dueAt: string, seen = 1, correct = 1) => ({ box, dueAt, seen, correct });

describe('learned and seen words', () => {
  it('a word is learned from box 2: one right answer (box 1) is not enough', () => {
    expect(LEARNED_BOX).toBe(2);
    const items = [item(0, at(0)), item(1, at(24)), item(2, at(72)), item(5, at(800))];
    expect(countLearned(items)).toBe(2);
  });

  it('a perfect first run leaves ten words seen and none learned', () => {
    const items = Array.from({ length: 10 }, () => item(1, at(24), 1, 1));
    expect(countLearned(items)).toBe(0);
    expect(countSeen(items)).toBe(10);
  });

  it('an item seeded by a history card or dialogue has not been seen yet', () => {
    expect(countSeen([item(0, at(0), 0, 0), item(1, at(24))])).toBe(1);
  });

  it('accuracy is right answers over all answers, and undefined before the first', () => {
    expect(overallAccuracy([])).toBeUndefined();
    expect(overallAccuracy([item(0, at(0), 0, 0)])).toBeUndefined();
    expect(overallAccuracy([item(1, at(1), 4, 3), item(0, at(1), 6, 3)])).toBeCloseTo(0.6);
  });
});

describe('describeDueIn', () => {
  it('counts minutes inside the hour, at least one', () => {
    expect(describeDueIn(new Date(NOW.getTime() + 20 * 60_000), NOW)).toEqual({ unit: 'minutes', n: 20 });
    expect(describeDueIn(new Date(NOW.getTime() + 5_000), NOW)).toEqual({ unit: 'minutes', n: 1 });
  });

  it('counts hours under half a day, rounding up', () => {
    expect(describeDueIn(new Date(NOW.getTime() + 4.2 * 3_600_000), NOW)).toEqual({ unit: 'hours', n: 5 });
  });

  it('says tomorrow for the next calendar day, even when it is under a day away', () => {
    expect(describeDueIn(new Date(2026, 11, 12, 9, 0), NOW)).toEqual({ unit: 'tomorrow', n: 1 });
    expect(describeDueIn(new Date(2026, 11, 12, 14, 0), NOW)).toEqual({ unit: 'tomorrow', n: 1 });
  });

  it('counts calendar days further out', () => {
    expect(describeDueIn(new Date(2026, 11, 14, 14, 0), NOW)).toEqual({ unit: 'days', n: 3 });
  });
});

describe('nextReviewOf', () => {
  it('is none for an empty deck: nothing to be caught up on', () => {
    expect(nextReviewOf([], NOW)).toEqual({ kind: 'none' });
  });

  it('counts what is due this moment', () => {
    expect(nextReviewOf([item(0, at(-1)), item(1, at(0)), item(2, at(30))], NOW)).toEqual({ kind: 'due', count: 2 });
  });

  it('names the earliest due time when everything is scheduled for later', () => {
    const next = nextReviewOf([item(2, at(72)), item(1, at(5)), item(1, at(24))], NOW);
    expect(next).toEqual({ kind: 'later', at: at(5), in: { unit: 'hours', n: 5 } });
  });
});
