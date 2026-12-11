import { STREAK } from '@/city/economy';
import type { SaveFile } from './persist';

type Streak = SaveFile['streak'];

export function dateAddDays(dateStr: string, delta: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `from` is later). */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86_400_000);
}

/**
 * Days with no finished work between the last active day and `today`: 0 when the last active day
 * was yesterday or later, 3 after a Monday-to-Friday gap. A streak freeze covers exactly one of
 * them, so this is also the number of freezes it takes to keep the streak alive.
 */
export function missedDays(lastActiveDate: string, today: string): number {
  return Math.max(0, daysBetween(lastActiveDate, today) - 1);
}

/** What moving a streak to a new day did — `applyStreak` returns the `streak`, the UI tells the rest. */
export interface StreakStep {
  streak: Streak;
  /** Freezes spent to carry the streak over missed days. */
  freezesUsed: number;
  /** The streak ran out of freezes and started over at 1. */
  reset: boolean;
  /** Length the streak had before this step. */
  previous: number;
  /** Missed days in the gap (0 for a consecutive day). */
  missed: number;
  /** Freezes in stock before this step. */
  freezesBefore: number;
  /** A freeze was granted (every 7th day, while there is room to store it). */
  freezeEarned: boolean;
}

/**
 * Moves the streak to `today`. `extraFreezes` is the city's `streakFreeze` perk total: it raises
 * the number of freezes that can be *stored*, while the weekly grant stays at one. Scaling the
 * grant instead would hand a fully-built city five freezes a week and make the streak
 * unloseable — the perk is meant to be a deeper safety net, not an off switch.
 *
 * **A freeze covers exactly one missed day.** A gap of N missed days takes N freezes and keeps
 * the streak going; with fewer freezes than missed days the streak starts over at 1 and the
 * freezes that were in stock are gone too (they were spent trying to hold it).
 */
export function stepStreak(streak: Streak, today: string, extraFreezes: number): StreakStep {
  const freezesBefore = streak.freezesAvailable;
  const idle: StreakStep = {
    streak,
    freezesUsed: 0,
    reset: false,
    previous: streak.current,
    missed: 0,
    freezesBefore,
    freezeEarned: false,
  };
  // Same day, or a stored date from the future (clock set back, another time zone): nothing moves.
  if (streak.lastActiveDate !== null && streak.lastActiveDate >= today) return idle;

  const maxFreezes = STREAK.maxFreezes + extraFreezes;
  const missed = streak.lastActiveDate === null ? 0 : missedDays(streak.lastActiveDate, today);
  let current: number;
  let freezesAvailable = freezesBefore;
  let freezesUsed = 0;
  let reset = false;

  if (streak.lastActiveDate === null) {
    current = 1;
  } else if (missed === 0) {
    current = streak.current + 1;
  } else if (freezesAvailable >= missed) {
    // Every missed day is absorbed by a freeze instead of resetting the streak.
    current = streak.current + 1;
    freezesAvailable -= missed;
    freezesUsed = missed;
  } else {
    current = 1;
    freezesAvailable = 0;
    reset = streak.current > 0;
  }

  let freezeEarned = false;
  if (current > 0 && current % STREAK.freezeEveryDays === 0) {
    const stored = Math.min(freezesAvailable + 1, maxFreezes);
    freezeEarned = stored > freezesAvailable;
    freezesAvailable = stored;
  }

  return {
    streak: {
      current,
      longest: Math.max(streak.longest, current),
      lastActiveDate: today,
      freezesAvailable,
    },
    freezesUsed,
    reset,
    previous: streak.current,
    missed,
    freezesBefore,
    freezeEarned,
  };
}

export function applyStreak(streak: Streak, today: string, extraFreezes: number): Streak {
  return stepStreak(streak, today, extraFreezes).streak;
}

/**
 * The streak as the learner should see it today. The stored one only moves when a lesson quiz or
 * a review is finished, so a streak that lapsed days ago still reads its old length until then;
 * it shows as 0 unless the freezes in stock would still cover every missed day (see `stepStreak`).
 */
export function visibleStreak(streak: Streak, today: string): number {
  if (streak.lastActiveDate === null) return 0;
  if (streak.lastActiveDate >= today) return streak.current;
  return streak.freezesAvailable >= missedDays(streak.lastActiveDate, today) ? streak.current : 0;
}

/** What the learner should be told about a step: a streak saved by freezes, lost, or a freeze earned. */
export type StreakEvent =
  | { kind: 'saved'; used: number; days: number }
  | { kind: 'reset'; previous: number; missed: number; freezes: number }
  | { kind: 'earned'; days: number; freezes: number; max: number };

/** The announcements a step deserves; a lost streak of a single day is not worth one. */
export function streakEventsOf(step: StreakStep, extraFreezes: number): StreakEvent[] {
  const events: StreakEvent[] = [];
  if (step.freezesUsed > 0) {
    events.push({ kind: 'saved', used: step.freezesUsed, days: step.streak.current });
  }
  if (step.reset && step.previous >= 2) {
    events.push({ kind: 'reset', previous: step.previous, missed: step.missed, freezes: step.freezesBefore });
  }
  if (step.freezeEarned) {
    events.push({
      kind: 'earned',
      days: step.streak.current,
      freezes: step.streak.freezesAvailable,
      max: STREAK.maxFreezes + extraFreezes,
    });
  }
  return events;
}

/**
 * Merges the streaks of two devices. Taking the record with the later `lastActiveDate` alone is
 * wrong: a device that sat idle for a few days and then finished one lesson shows up with
 * "today, 1 day, no freezes" and would overwrite the real streak from the other device. Instead
 * the older record is played forward to the newer date (exactly as if this device had finished
 * something on it) and the longer of the two streaks wins, together with its freezes.
 */
export function mergeStreaks(local: Streak, remote: Streak, extraFreezes: number): Streak {
  const longest = Math.max(local.longest, remote.longest);
  if (local.lastActiveDate === null && remote.lastActiveDate === null) {
    return { ...local, longest };
  }
  if (local.lastActiveDate === null) return { ...remote, longest };
  if (remote.lastActiveDate === null) return { ...local, longest };

  const date = local.lastActiveDate >= remote.lastActiveDate ? local.lastActiveDate : remote.lastActiveDate;
  const a = applyStreak(local, date, extraFreezes);
  const b = applyStreak(remote, date, extraFreezes);
  const winner =
    a.current !== b.current
      ? a.current > b.current ? a : b
      : a.freezesAvailable >= b.freezesAvailable ? a : b;
  return { ...winner, longest: Math.max(longest, winner.longest) };
}
