import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeRewardBreakdown } from '@/quiz/engine';
import { getAllLessons } from '@/content/registry';
import { useAppStore } from '@/store/appStore';
import { freshSave, migrateSave, todayStr } from '@/store/persist';
import { mergeSaves } from '@/store/cloudSync';
import { onStreakEvents } from '@/store/streakEvents';
import { dateAddDays, type StreakEvent } from '@/store/streak';

const passed = {
  score: 5,
  total: 5,
  passed: true,
  xp: 100,
  coins: 50,
  perfect: true,
  passScore: 4,
  alreadyPassedBefore: false,
  capped: false,
  breakdown: computeRewardBreakdown(5, {
    baseXp: 80,
    passScore: 4,
    totalQuestions: 5,
    alreadyPassedBefore: false,
    streakDays: 0,
    perkXpMultiplier: 1,
    perkCoinMultiplier: 1,
  }),
};

function resetStore() {
  useAppStore.getState().resetSave(false);
}

describe('daily income is only "collected" when something was paid', () => {
  beforeEach(resetStore);
  afterEach(resetStore);

  const withHut = (level: number) =>
    useAppStore.setState({ city: { buildings: { hut: { level, builtAt: '' } } } });

  it('pays nothing and stamps nothing without an income building', () => {
    expect(useAppStore.getState().claimDailyIncome()).toBe(0);
    const s = useAppStore.getState();
    expect(s.dailyIncomeClaimedOn).toBeNull();
    expect(s.dailyIncomePaid).toBe(0);
    expect(s.wallet.coins).toBe(0);
  });

  it('pays a building built later the same day, once, and records what was paid', () => {
    useAppStore.getState().claimDailyIncome(); // the app opened before the building existed
    withHut(1);
    const paid = useAppStore.getState().claimDailyIncome();
    expect(paid).toBeGreaterThan(0);
    const s = useAppStore.getState();
    expect(s).toMatchObject({ dailyIncomeClaimedOn: todayStr(), dailyIncomePaid: paid });
    expect(s.wallet.coins).toBe(paid);
    expect(useAppStore.getState().claimDailyIncome()).toBe(0);
    expect(useAppStore.getState().wallet.coins).toBe(paid);
  });

  it('keeps the paid amount when the building is upgraded afterwards', () => {
    withHut(1);
    const paid = useAppStore.getState().claimDailyIncome();
    withHut(3);
    expect(useAppStore.getState().claimDailyIncome()).toBe(0);
    expect(useAppStore.getState().dailyIncomePaid).toBe(paid);
  });

  it('reads an old save with no paid amount as 0', () => {
    const old = JSON.parse(JSON.stringify(freshSave()));
    delete old.dailyIncomePaid;
    old.dailyIncomeClaimedOn = todayStr();
    expect(migrateSave(old)).toMatchObject({ dailyIncomeClaimedOn: todayStr(), dailyIncomePaid: 0 });
  });

  it('merges the later claim day with the amount paid on it', () => {
    const a = { ...freshSave(), dailyIncomeClaimedOn: '2026-03-01', dailyIncomePaid: 4 };
    const b = { ...freshSave(), dailyIncomeClaimedOn: '2026-03-02', dailyIncomePaid: 9 };
    expect(mergeSaves(a, b)).toMatchObject({ dailyIncomeClaimedOn: '2026-03-02', dailyIncomePaid: 9 });
    expect(mergeSaves(b, a)).toMatchObject({ dailyIncomeClaimedOn: '2026-03-02', dailyIncomePaid: 9 });
    const same = { ...freshSave(), dailyIncomeClaimedOn: '2026-03-02', dailyIncomePaid: 0 };
    expect(mergeSaves(same, b)).toMatchObject({ dailyIncomeClaimedOn: '2026-03-02', dailyIncomePaid: 9 });
  });
});

describe('Marathon counts distinct paid lessons', () => {
  beforeEach(resetStore);
  afterEach(resetStore);

  it('is not earned by repeating one lesson three times', () => {
    const id = getAllLessons()[0].meta.id;
    for (let i = 0; i < 3; i++) useAppStore.getState().recordAttempt(id, passed, ['q']);
    expect(useAppStore.getState().achievements.counters.bestDay).toBe(1);
  });

  it('counts three different lessons passed in a day', () => {
    for (const lesson of getAllLessons().slice(0, 3)) {
      useAppStore.getState().recordAttempt(lesson.meta.id, passed, ['q']);
    }
    expect(useAppStore.getState().achievements.counters.bestDay).toBe(3);
  });

  it('does not count a lesson that was not passed', () => {
    const id = getAllLessons()[0].meta.id;
    useAppStore.getState().recordAttempt(id, { ...passed, passed: false }, ['q']);
    expect(useAppStore.getState().achievements.counters.bestDay ?? 0).toBe(0);
  });
});

describe('the store reports streak events', () => {
  beforeEach(resetStore);
  afterEach(resetStore);

  /** Finishes one quiz with the streak last active `daysAgo` days ago; returns what was announced. */
  function finishQuiz(streak: { current: number; freezesAvailable: number }, daysAgo: number): StreakEvent[] {
    const seen: StreakEvent[] = [];
    const off = onStreakEvents((events) => seen.push(...events));
    useAppStore.setState({
      streak: { ...streak, longest: streak.current, lastActiveDate: dateAddDays(todayStr(), -daysAgo) },
    });
    useAppStore.getState().recordAttempt(getAllLessons()[0].meta.id, passed, ['q']);
    off();
    return seen;
  }

  it('announces freezes that saved the streak', () => {
    // Active 3 days ago = 2 missed days, 2 freezes.
    expect(finishQuiz({ current: 10, freezesAvailable: 2 }, 3)).toEqual([{ kind: 'saved', used: 2, days: 11 }]);
    expect(useAppStore.getState().streak).toMatchObject({ current: 11, freezesAvailable: 0 });
    expect(useAppStore.getState().achievements.counters.freezesUsed).toBe(1);
  });

  it('announces a lost streak when the freezes fall short', () => {
    expect(finishQuiz({ current: 10, freezesAvailable: 1 }, 4)).toEqual([
      { kind: 'reset', previous: 10, missed: 3, freezes: 1 },
    ]);
    expect(useAppStore.getState().streak).toMatchObject({ current: 1, freezesAvailable: 0 });
    expect(useAppStore.getState().achievements.counters.freezesUsed ?? 0).toBe(0);
  });

  it('announces a freeze earned on the 7th day', () => {
    expect(finishQuiz({ current: 6, freezesAvailable: 0 }, 1)).toEqual([
      { kind: 'earned', days: 7, freezes: 1, max: 2 },
    ]);
  });

  it('says nothing for an ordinary day or a second quiz on the same day', () => {
    expect(finishQuiz({ current: 3, freezesAvailable: 0 }, 1)).toEqual([]);
    const seen: StreakEvent[] = [];
    const off = onStreakEvents((events) => seen.push(...events));
    useAppStore.getState().recordAttempt(getAllLessons()[0].meta.id, passed, ['q']);
    off();
    expect(seen).toEqual([]);
  });
});

describe('only a press of a listen button counts as a listen', () => {
  const speak = vi.fn();

  beforeEach(() => {
    resetStore();
    speak.mockClear();
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { cancel: vi.fn(), speak, getVoices: () => [] },
    });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(public text: string) {}
      },
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    // @ts-expect-error remove the stub again
    delete window.speechSynthesis;
    resetStore();
  });

  const plays = () => useAppStore.getState().achievements.counters.audioPlays ?? 0;

  it('speaking a picked option, token or pair is feedback, not a listen', async () => {
    const { speakSwedish } = await import('@/lib/tts');
    for (let i = 0; i < 12; i++) speakSwedish('hej');
    expect(speak).toHaveBeenCalledTimes(12);
    expect(plays()).toBe(0);
  });

  it('a press of a play button counts', async () => {
    const { listenSwedish } = await import('@/lib/tts');
    listenSwedish('hej');
    listenSwedish('hej');
    expect(speak).toHaveBeenCalledTimes(2);
    expect(plays()).toBe(2);
  });

  it('a 0/10 run of clicking only options earns nothing', async () => {
    const { speakSwedish } = await import('@/lib/tts');
    const { evaluateAchievements } = await import('@/achievements/metrics');
    for (let i = 0; i < 10; i++) speakSwedish('hej');
    const listener = evaluateAchievements(useAppStore.getState()).find((s) => s.achievement.id === 'listener');
    expect(listener?.value).toBe(0);
    expect(listener?.liveTier).toBe(0);
  });
});

describe('the wrong-answer sound', () => {
  const oscillators: number[] = [];
  let created = 0;

  class FakeContext {
    currentTime = 0;
    state = 'running';
    destination = {};
    constructor() {
      created++;
    }
    resume() {}
    createOscillator() {
      const node = {
        type: 'sine',
        frequency: { value: 0 },
        connect: (n: unknown) => n,
        start: () => {},
        stop: () => {},
      };
      oscillators.push(1);
      return node;
    }
    createGain() {
      return {
        gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        connect: (n: unknown) => n,
      };
    }
  }

  beforeEach(() => {
    oscillators.length = 0;
    created = 0;
    vi.stubGlobal('AudioContext', FakeContext);
    window.AudioContext = FakeContext as unknown as typeof AudioContext;
    resetStore();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    resetStore();
  });

  it('plays a quiet note when the sound is on', async () => {
    const { playIncorrect } = await import('@/lib/sound');
    playIncorrect();
    expect(oscillators.length).toBeGreaterThan(0);
  });

  it('plays nothing when the sound is off', async () => {
    const { playIncorrect, playCorrect } = await import('@/lib/sound');
    useAppStore.getState().setSound(false);
    playIncorrect();
    playCorrect();
    expect(oscillators.length).toBe(0);
    expect(created).toBe(0);
  });
});

describe('merging the Marathon day', () => {
  const withDay = (day: { date: string; lessons: number; ids?: string[] }) => {
    const s = freshSave();
    s.achievements = { ...s.achievements, day };
    return s;
  };

  it('unions the lesson ids of the same day, in either order, and is idempotent', () => {
    const a = withDay({ date: '2026-03-02', lessons: 2, ids: ['x', 'y'] });
    const b = withDay({ date: '2026-03-02', lessons: 2, ids: ['y', 'z'] });
    const ab = mergeSaves(a, b).achievements.day;
    expect(ab.lessons).toBe(3);
    expect([...(ab.ids ?? [])].sort()).toEqual(['x', 'y', 'z']);
    expect(mergeSaves(b, a).achievements.day.lessons).toBe(3);
    expect(mergeSaves(mergeSaves(a, b), b).achievements.day).toEqual(ab);
  });

  it('does not trust an old count that has no ids behind it next to ids', () => {
    const old = withDay({ date: '2026-03-02', lessons: 5 });
    const fresh = withDay({ date: '2026-03-02', lessons: 1, ids: ['x'] });
    expect(mergeSaves(old, fresh).achievements.day).toEqual({ date: '2026-03-02', lessons: 1, ids: ['x'] });
    expect(mergeSaves(fresh, old).achievements.day).toEqual({ date: '2026-03-02', lessons: 1, ids: ['x'] });
  });
});
