import type { StreakEvent } from './streak';

/**
 * A tiny channel from the store to the toasts. The store moves the streak when a quiz or a
 * review is finished and says what happened (a freeze saved it, it ran out, a freeze was
 * earned); `AchievementToasts` listens and shows it. Nothing is kept here: an event nobody
 * listens to — a test, a merge — is simply dropped, and none of it is part of the save.
 */
type Listener = (events: StreakEvent[]) => void;

const listeners = new Set<Listener>();

export function emitStreakEvents(events: StreakEvent[]): void {
  if (events.length === 0) return;
  for (const listener of listeners) listener(events);
}

export function onStreakEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
