import { isDue, LEARNED_BOX } from './scheduler';

/** The slice of an item's progress these figures need (`ItemProgress` has more). */
export interface ItemLike {
  box: number;
  dueAt: string;
  seen: number;
  correct: number;
}

/** Items that reached the "learned" box — see `LEARNED_BOX` for the rule. */
export function countLearned(items: ItemLike[]): number {
  return items.filter((i) => i.box >= LEARNED_BOX).length;
}

/**
 * Items answered at least once. An item seeded by reading a history card or a dialogue sits in
 * the review deck with `seen: 0`; it is on the learner's list but not yet seen in a quiz.
 */
export function countSeen(items: ItemLike[]): number {
  return items.filter((i) => i.seen > 0).length;
}

/** Share of recorded answers that were right, 0-1; undefined before the first answer. */
export function overallAccuracy(items: ItemLike[]): number | undefined {
  let seen = 0;
  let correct = 0;
  for (const i of items) {
    seen += i.seen;
    correct += i.correct;
  }
  return seen > 0 ? correct / seen : undefined;
}

/** How far away a moment is, in the unit a person would say it in. */
export type DueIn =
  | { unit: 'minutes'; n: number }
  | { unit: 'hours'; n: number }
  | { unit: 'tomorrow'; n: 1 }
  | { unit: 'days'; n: number };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * "in 20 min", "in 5 h", "tomorrow", "in 3 days" for a moment in the future. Under half a day
 * it is minutes or hours; further out it is counted in calendar days, so 10 p.m. to 9 a.m. the
 * next morning reads "tomorrow" and not "in 11 h".
 */
export function describeDueIn(at: Date, now: Date = new Date()): DueIn {
  const diff = Math.max(0, at.getTime() - now.getTime());
  if (diff < HOUR) return { unit: 'minutes', n: Math.max(1, Math.ceil(diff / MINUTE)) };
  if (diff < 12 * HOUR) return { unit: 'hours', n: Math.ceil(diff / HOUR) };
  const days = Math.round((startOfDay(at) - startOfDay(now)) / (24 * HOUR));
  if (days <= 0) return { unit: 'hours', n: Math.ceil(diff / HOUR) };
  if (days === 1) return { unit: 'tomorrow', n: 1 };
  return { unit: 'days', n: days };
}

/** What the review deck holds right now. */
export type NextReview =
  /** Nothing is tracked yet: no quiz was finished and no card or dialogue was read. */
  | { kind: 'none' }
  /** `count` items are due this moment. */
  | { kind: 'due'; count: number }
  /** Everything is scheduled for later; the earliest is `at`. */
  | { kind: 'later'; at: string; in: DueIn };

export function nextReviewOf(items: Pick<ItemLike, 'dueAt'>[], now: Date = new Date()): NextReview {
  if (items.length === 0) return { kind: 'none' };
  let due = 0;
  let earliest: string | null = null;
  for (const i of items) {
    if (isDue(i.dueAt, now)) due += 1;
    else if (earliest === null || i.dueAt < earliest) earliest = i.dueAt;
  }
  if (due > 0 || earliest === null) return { kind: 'due', count: due };
  return { kind: 'later', at: earliest, in: describeDueIn(new Date(earliest), now) };
}
