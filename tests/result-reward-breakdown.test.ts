import { describe, expect, it } from 'vitest';
import { computeRewardBreakdown, computeRewards, scoreOf, type QuizSession, type RewardInputs } from '@/quiz/engine';
import { REWARDS } from '@/city/economy';
import { useAppStore } from '@/store/appStore';
import { claimPendingAchievements } from '@/store/achievements';
import { evaluateAchievements } from '@/achievements/metrics';
import { getAchievements } from '@/content/registry';
import { achievementTierCoins } from '@/city/economy';
import type { SaveFile } from '@/store/persist';

const inputs: RewardInputs = {
  baseXp: 100,
  passScore: 7,
  totalQuestions: 10,
  alreadyPassedBefore: false,
  streakDays: 0,
  perkXpMultiplier: 1,
  perkCoinMultiplier: 1,
};

function session(results: QuizSession['results']): QuizSession {
  return { lessonId: 'x', seed: 's', attemptNumber: 1, questions: [], results };
}

const right = (n: number) => Array.from({ length: n }, (_, i) => ({ questionId: `q${i}`, correct: true }));

describe('computeRewardBreakdown', () => {
  it('multiplies out to exactly the XP and coins the run pays', () => {
    const full: RewardInputs = { ...inputs, alreadyPassedBefore: true, streakDays: 4, perkXpMultiplier: 1.09, perkCoinMultiplier: 1.05 };
    const reward = computeRewards(session(right(10)), full);
    const b = reward.breakdown;
    expect(b.repeatMultiplier).toBe(REWARDS.repeatXpMultiplier);
    expect(b.perfectMultiplier).toBe(REWARDS.perfectBonus);
    expect(b.streakMultiplier).toBeCloseTo(1 + 4 * REWARDS.streakBonusPerDay);
    const product = b.baseXp * b.scoreShare * b.repeatMultiplier * b.perfectMultiplier * b.perkXpMultiplier * b.streakMultiplier;
    expect(reward.xp).toBe(Math.round(product));
    expect(reward.coins).toBe(Math.round(reward.xp * b.coinsPerXp * b.perkCoinMultiplier));
    expect(b.xp).toBe(reward.xp);
    expect(b.coins).toBe(reward.coins);
  });

  it('caps the streak bonus at the configured number of days', () => {
    const b = computeRewardBreakdown(10, { ...inputs, streakDays: 99 });
    expect(b.streakMultiplier).toBeCloseTo(1 + REWARDS.streakBonusCapDays * REWARDS.streakBonusPerDay);
    expect(b.streakDays).toBe(99);
  });

  it('is all neutral multipliers for a plain first pass', () => {
    const b = computeRewardBreakdown(8, inputs);
    expect(b).toMatchObject({ repeatMultiplier: 1, perfectMultiplier: 1, perkXpMultiplier: 1, streakMultiplier: 1 });
    expect(b.scoreShare).toBeCloseTo(0.8);
    expect(b.xp).toBe(80);
    expect(b.coins).toBe(40);
  });

  it('pays nothing below the pass mark but still reports the parts', () => {
    const reward = computeRewards(session(right(6)), inputs);
    expect(reward).toMatchObject({ passed: false, xp: 0, coins: 0, passScore: 7, capped: false });
    expect(reward.breakdown.scoreShare).toBeCloseTo(0.6);
    expect(reward.breakdown.xp).toBe(0);
  });

  it('carries the threshold and whether the lesson was passed before', () => {
    const reward = computeRewards(session(right(10)), { ...inputs, alreadyPassedBefore: true });
    expect(reward).toMatchObject({ passScore: 7, alreadyPassedBefore: true });
  });

  it('scores half-credit answers as 0.5, which is why a score can be fractional', () => {
    const results = [
      ...right(3),
      { questionId: 'a', correct: true, retried: true },
      { questionId: 'b', correct: true, almost: true },
      { questionId: 'c', correct: false },
    ];
    expect(scoreOf(results)).toBe(4);
    expect(scoreOf([...results, { questionId: 'd', correct: true, retried: true }])).toBe(4.5);
  });
});

describe('recordAttempt marks a run over the daily limit as capped', () => {
  it('pays nothing and says why, keeping what the run was worth', () => {
    useAppStore.getState().resetSave(false);
    const reward = computeRewards(session(right(10)), inputs);
    const store = useAppStore.getState();
    for (let i = 0; i < REWARDS.dailyRewardedRunsPerLesson; i++) {
      expect(store.recordAttempt('l/limit', reward, []).capped).toBe(false);
    }
    const over = useAppStore.getState().recordAttempt('l/limit', reward, []);
    expect(over).toMatchObject({ xp: 0, coins: 0, capped: true });
    expect(over.breakdown.xp).toBe(reward.xp);
  });

  it('does not call a failed run capped', () => {
    useAppStore.getState().resetSave(false);
    const failed = computeRewards(session(right(2)), inputs);
    expect(useAppStore.getState().recordAttempt('l/fail', failed, []).capped).toBe(false);
  });
});

describe('claimPendingAchievements', () => {
  it('claims a chained unlock in the same call: the coins one tier pays qualify another', () => {
    const coinsHeld = getAchievements().find((a) => a.metric === 'coinsHeld')!;
    const xpMedal = getAchievements().find((a) => a.metric === 'xp')!;
    const firstTier = coinsHeld.tiers[0];
    useAppStore.getState().resetSave(false);
    // Just short of the first "coins held" tier, with the XP for the first XP tier: claiming
    // that one pays coins, which lifts the wallet over the line only in a second round.
    const start = firstTier - 1;
    useAppStore.setState({ wallet: { xp: xpMedal.tiers[0], coins: start, coinsSpent: 0 } });
    const before = evaluateAchievements(useAppStore.getState() as SaveFile);
    expect(before.find((s) => s.achievement.id === coinsHeld.id)!.liveTier).toBe(0);
    expect(before.find((s) => s.achievement.id === xpMedal.id)!.liveTier).toBe(1);

    const claimed = claimPendingAchievements();
    const chained = claimed.find((u) => u.id === coinsHeld.id);
    expect(claimed.find((u) => u.id === xpMedal.id)).toMatchObject({ from: 0, to: 1 });
    expect(chained).toMatchObject({ from: 0, to: 1, coins: achievementTierCoins(1) });

    // What was reported is exactly what the wallet received, and nothing is left to claim.
    const paid = claimed.reduce((n, u) => n + u.coins, 0);
    expect(useAppStore.getState().wallet.coins).toBe(start + paid);
    expect(claimPendingAchievements()).toEqual([]);
    const ids = claimed.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    useAppStore.getState().resetSave(false);
  });

  it('reports nothing for a save with nothing to claim', () => {
    useAppStore.getState().resetSave(false);
    expect(claimPendingAchievements()).toEqual([]);
  });
});
