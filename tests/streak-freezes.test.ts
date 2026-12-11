import { describe, expect, it } from 'vitest';
import { applyStreak, missedDays, stepStreak, streakEventsOf, visibleStreak, mergeStreaks } from '@/store/streak';
import { STREAK } from '@/city/economy';

const streak = (over: Partial<ReturnType<typeof applyStreak>> = {}) => ({
  current: 10,
  longest: 10,
  lastActiveDate: '2026-03-01',
  freezesAvailable: 0,
  ...over,
});

/** `missed` days with no activity between the last active day and today. */
function today(missed: number): string {
  return new Date(Date.UTC(2026, 2, 1 + missed + 1)).toISOString().slice(0, 10);
}

describe('a streak freeze covers exactly one missed day', () => {
  it('counts the missed days between two dates', () => {
    expect(missedDays('2026-03-01', '2026-03-02')).toBe(0);
    expect(missedDays('2026-03-01', '2026-03-03')).toBe(1);
    expect(missedDays('2026-03-01', '2026-03-11')).toBe(9);
    expect(missedDays('2026-03-05', '2026-03-01')).toBe(0);
  });

  const cases: Array<[missed: number, freezes: number]> = [];
  for (const missed of [1, 2, 3, 10]) for (const freezes of [0, 1, 2, 5]) cases.push([missed, freezes]);

  it.each(cases)('after %i missed day(s) with %i freeze(s)', (missed, freezes) => {
    const before = streak({ freezesAvailable: freezes });
    const after = applyStreak(before, today(missed), 5);
    expect(after.lastActiveDate).toBe(today(missed));
    if (freezes >= missed) {
      // Saved: one freeze per missed day.
      expect(after.current).toBe(11);
      expect(after.freezesAvailable).toBe(freezes - missed);
      expect(visibleStreak(before, today(missed))).toBe(10);
    } else {
      // Not enough freezes: the streak starts over and the freezes in stock are gone.
      expect(after.current).toBe(1);
      expect(after.freezesAvailable).toBe(0);
      expect(after.longest).toBe(10);
      expect(visibleStreak(before, today(missed))).toBe(0);
    }
  });

  it('is the case the bug report named: streak 20, gap of 10 days, one freeze', () => {
    const after = applyStreak(streak({ current: 20, longest: 20, freezesAvailable: 1 }), today(10), 0);
    expect(after.current).toBe(1);
    expect(after.freezesAvailable).toBe(0);
  });

  it('a consecutive day spends nothing', () => {
    const after = applyStreak(streak({ freezesAvailable: 2 }), today(0), 0);
    expect(after).toMatchObject({ current: 11, freezesAvailable: 2 });
  });

  it('leaves the streak alone for the same day or a stored date from the future', () => {
    const same = streak({ lastActiveDate: '2026-03-01', freezesAvailable: 1 });
    expect(applyStreak(same, '2026-03-01', 0)).toBe(same);
    expect(applyStreak(same, '2026-02-20', 0)).toBe(same);
    expect(visibleStreak(same, '2026-02-20')).toBe(10);
  });

  it('starts a streak at 1 for a save that never had one', () => {
    const fresh = { current: 0, longest: 0, lastActiveDate: null, freezesAvailable: 0 };
    expect(applyStreak(fresh, '2026-03-01', 0)).toMatchObject({ current: 1, longest: 1 });
    expect(stepStreak(fresh, '2026-03-01', 0).reset).toBe(false);
  });
});

describe('freezes are earned on the 7th day, up to the cap', () => {
  it('grants one on every 7th consecutive day', () => {
    const step = stepStreak(streak({ current: 6, lastActiveDate: '2026-03-01' }), '2026-03-02', 0);
    expect(step.streak).toMatchObject({ current: 7, freezesAvailable: 1 });
    expect(step.freezeEarned).toBe(true);
  });

  it('does not report an earned freeze when the store is full', () => {
    const full = streak({ current: 13, freezesAvailable: STREAK.maxFreezes });
    const step = stepStreak(full, '2026-03-02', 0);
    expect(step.streak.freezesAvailable).toBe(STREAK.maxFreezes);
    expect(step.freezeEarned).toBe(false);
    // The city perk raises the ceiling.
    expect(stepStreak(full, '2026-03-02', 1).freezeEarned).toBe(true);
  });

  it('can save a streak and earn a freeze on the same day', () => {
    const step = stepStreak(streak({ current: 6, freezesAvailable: 2 }), today(1), 0);
    expect(step).toMatchObject({ freezesUsed: 1, freezeEarned: true });
    expect(step.streak).toMatchObject({ current: 7, freezesAvailable: 2 });
  });
});

describe('what the learner is told', () => {
  it('announces a streak saved by freezes', () => {
    const step = stepStreak(streak({ freezesAvailable: 2 }), today(2), 0);
    expect(streakEventsOf(step, 0)).toEqual([{ kind: 'saved', used: 2, days: 11 }]);
  });

  it('announces a lost streak, and how many freezes could not cover it', () => {
    const step = stepStreak(streak({ freezesAvailable: 1 }), today(3), 0);
    expect(streakEventsOf(step, 0)).toEqual([{ kind: 'reset', previous: 10, missed: 3, freezes: 1 }]);
  });

  it('stays quiet for a lost streak of one day, a normal day and the first day', () => {
    expect(streakEventsOf(stepStreak(streak({ current: 1 }), today(4), 0), 0)).toEqual([]);
    expect(streakEventsOf(stepStreak(streak(), today(0), 0), 0)).toEqual([]);
    const fresh = { current: 0, longest: 0, lastActiveDate: null, freezesAvailable: 0 };
    expect(streakEventsOf(stepStreak(fresh, '2026-03-01', 0), 0)).toEqual([]);
  });

  it('announces an earned freeze with the cap', () => {
    const step = stepStreak(streak({ current: 6 }), today(0), 1);
    expect(streakEventsOf(step, 1)).toEqual([{ kind: 'earned', days: 7, freezes: 1, max: STREAK.maxFreezes + 1 }]);
  });
});

describe('merging streaks follows the same rule', () => {
  it('does not let one freeze rescue the older device across a long gap', () => {
    const idle = streak({ current: 20, longest: 20, lastActiveDate: '2026-03-01', freezesAvailable: 1 });
    const active = streak({ current: 2, longest: 2, lastActiveDate: '2026-03-12', freezesAvailable: 0 });
    // Played forward 10 missed days with one freeze the idle streak is lost, so the active one wins.
    expect(mergeStreaks(idle, active, 0)).toMatchObject({ current: 2, lastActiveDate: '2026-03-12' });
  });

  it('still rescues the older device when the freezes cover the gap', () => {
    const idle = streak({ current: 10, longest: 10, lastActiveDate: '2026-03-01', freezesAvailable: 2 });
    const active = streak({ current: 2, longest: 2, lastActiveDate: '2026-03-04', freezesAvailable: 0 });
    expect(mergeStreaks(idle, active, 0)).toMatchObject({ current: 11, freezesAvailable: 0 });
  });
});
