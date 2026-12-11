import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '@/store/appStore';
import { todayStr } from '@/store/persist';
import { visibleStreak } from '@/store/streak';
import { computeRewardBreakdown } from '@/quiz/engine';

const noStreak = { current: 0, longest: 0, lastActiveDate: null, freezesAvailable: 0 };

describe('a day counts only when something was finished', () => {
  beforeEach(() => useAppStore.getState().resetSave(false));

  it('a fresh save has no streak and no active day', () => {
    const s = useAppStore.getState();
    expect(s.streak).toEqual(noStreak);
    expect(s.achievements.counters.daysActive ?? 0).toBe(0);
  });

  it('paying the daily income (what opening the app does) does not start a day', () => {
    useAppStore.getState().claimDailyIncome();
    const s = useAppStore.getState();
    expect(s.streak).toEqual(noStreak);
    expect(s.achievements.counters.daysActive ?? 0).toBe(0);
  });

  it('a finished lesson quiz starts the day, once', () => {
    const reward = {
      score: 3,
      total: 5,
      passed: false,
      xp: 0,
      coins: 0,
      perfect: false,
      passScore: 4,
      alreadyPassedBefore: false,
      capped: false,
      breakdown: computeRewardBreakdown(3, {
        baseXp: 80,
        passScore: 4,
        totalQuestions: 5,
        alreadyPassedBefore: false,
        streakDays: 0,
        perkXpMultiplier: 1,
        perkCoinMultiplier: 1,
      }),
    };
    useAppStore.getState().recordAttempt('sfi-a/none', reward, ['q']);
    useAppStore.getState().recordAttempt('sfi-a/none', reward, ['q']);
    const s = useAppStore.getState();
    expect(s.streak).toMatchObject({ current: 1, lastActiveDate: todayStr() });
    expect(s.achievements.counters.daysActive).toBe(1);
  });

  it('a finished review starts the day', () => {
    useAppStore.getState().touchDailyActivity();
    expect(useAppStore.getState().streak).toMatchObject({ current: 1, lastActiveDate: todayStr() });
  });
});

describe('the streak a learner sees', () => {
  const base = { current: 8, longest: 8, freezesAvailable: 0 };

  it('reads its length when today or yesterday was active', () => {
    expect(visibleStreak({ ...base, lastActiveDate: '2026-03-10' }, '2026-03-10')).toBe(8);
    expect(visibleStreak({ ...base, lastActiveDate: '2026-03-09' }, '2026-03-10')).toBe(8);
  });

  it('reads 0 once it lapsed with no freeze to carry it, or never started', () => {
    expect(visibleStreak({ ...base, lastActiveDate: '2026-03-05' }, '2026-03-10')).toBe(0);
    expect(visibleStreak({ ...base, lastActiveDate: null }, '2026-03-10')).toBe(0);
  });

  it('keeps its length while the freezes would still cover every missed day', () => {
    // Active on the 8th: only the 9th was missed, one freeze covers it.
    expect(visibleStreak({ ...base, freezesAvailable: 1, lastActiveDate: '2026-03-08' }, '2026-03-10')).toBe(8);
  });

  it('reads 0 when there are fewer freezes than missed days', () => {
    // Active on the 5th: four days missed, one freeze is not enough.
    expect(visibleStreak({ ...base, freezesAvailable: 1, lastActiveDate: '2026-03-05' }, '2026-03-10')).toBe(0);
    expect(visibleStreak({ ...base, freezesAvailable: 4, lastActiveDate: '2026-03-05' }, '2026-03-10')).toBe(8);
  });
});
