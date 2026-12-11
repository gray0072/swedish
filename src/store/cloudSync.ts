import { supabase } from './supabaseClient';
import { getActivePerks } from '@/city/perks';
import { mergeStreaks } from './streak';
import {
  migrateSave,
  type AchievementCounter,
  type AchievementState,
  type SaveFile,
  type ItemProgress,
  type LessonProgress,
  type BuildingState,
} from './persist';

// The Supabase project is shared with other apps (tanks, world-aviation), so the table name
// carries the app's prefix, like every storage key does (supabase/schema.sql).
const SAVES_TABLE = 'swedish_saves';

export function isCloudSyncAvailable(): boolean {
  return supabase !== null;
}

export async function signInWithGoogle(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.href },
  });
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export interface CloudUser {
  id: string;
  email: string | null;
}

function toCloudUser(session: { user: { id: string; email?: string } } | null): CloudUser | null {
  return session ? { id: session.user.id, email: session.user.email ?? null } : null;
}

export function onAuthStateChange(cb: (user: CloudUser | null) => void): () => void {
  if (!supabase) return () => {};
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => cb(toCloudUser(session)));
  return () => subscription.unsubscribe();
}

export async function getCurrentUser(): Promise<CloudUser | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return toCloudUser(data.session);
}

/**
 * `null` means "this user genuinely has no cloud save yet" — the safe case where pushing the
 * local save up is correct because there is nothing to lose. A Supabase error (RLS denial,
 * network failure, a row whose `data` doesn't parse) is a DIFFERENT case and must never be
 * treated the same way: silently returning `null` there previously made a fetch failure look
 * identical to "no save exists yet", so the caller (useCloudSync.ts) would push the current
 * (possibly empty, freshly-installed) local state over whatever was actually in the cloud —
 * overwriting real progress while still reporting "synced". Throwing here instead makes that
 * whole sync attempt fail loudly (status: 'error') rather than quietly destroying data.
 */
export async function fetchCloudSave(userId: string): Promise<SaveFile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from(SAVES_TABLE).select('data').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) return null; // no error AND no row: this user has never synced before — genuinely empty.
  return migrateSave(data.data); // a corrupted row is also a real failure, not "no save".
}

export async function pushCloudSave(userId: string, save: SaveFile): Promise<void> {
  if (!supabase) return;
  // supabase-js resolves with { data, error } instead of throwing on a failed request (an RLS
  // denial, a network error, …), so awaiting it alone proves nothing. Without checking `error`
  // here, a failed upsert was indistinguishable from a successful one to every caller, which is
  // how this app could report "synced" while the cloud row never actually existed.
  const { error } = await supabase
    .from(SAVES_TABLE)
    .upsert({ user_id: userId, data: save, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Merge — combines a local and a cloud save so progress made on either device
// survives, instead of one device's session clobbering the other's on sync.
// ---------------------------------------------------------------------------

/** A save that has never left freshSave()'s defaults — used to gate settings/language pull. */
function isLocalFresh(save: SaveFile): boolean {
  return (
    Object.keys(save.lessons).length === 0 &&
    Object.keys(save.items).length === 0 &&
    save.wallet.xp === 0 &&
    save.wallet.coins === 0
  );
}

function mergeLessons(
  a: Record<string, LessonProgress>,
  b: Record<string, LessonProgress>,
): Record<string, LessonProgress> {
  const out: Record<string, LessonProgress> = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id];
    const y = b[id];
    if (!x || !y) {
      out[id] = x ?? y;
      continue;
    }
    // Counters are monotonic and merged with max so re-running the merge (e.g. syncing
    // again before the other device has moved on) stays idempotent instead of double-counting.
    const newer = x.lastAttemptAt >= y.lastAttemptAt ? x : y;
    out[id] = {
      attempts: Math.max(x.attempts, y.attempts),
      bestScore: Math.max(x.bestScore, y.bestScore),
      passed: x.passed || y.passed,
      lastAttemptAt: newer.lastAttemptAt,
      rewardedRunsToday: newer.rewardedRunsToday,
      rewardedRunsDate: newer.rewardedRunsDate,
      lastRunQuestionIds: newer.lastRunQuestionIds,
    };
  }
  return out;
}

function mergeItems(
  a: Record<string, ItemProgress>,
  b: Record<string, ItemProgress>,
): Record<string, ItemProgress> {
  const out: Record<string, ItemProgress> = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id];
    const y = b[id];
    if (!x || !y) {
      out[id] = x ?? y;
      continue;
    }
    // SRS state (box/dueAt) is sequential, so it comes from whichever side reviewed the
    // item more recently; the seen/correct/wrong counters merge with max, same reasoning as lessons.
    const newer = x.lastSeenAt >= y.lastSeenAt ? x : y;
    out[id] = {
      box: newer.box,
      dueAt: newer.dueAt,
      lastCorrect: newer.lastCorrect,
      lastSeenAt: newer.lastSeenAt,
      seen: Math.max(x.seen, y.seen),
      correct: Math.max(x.correct, y.correct),
      wrong: Math.max(x.wrong, y.wrong),
    };
  }
  return out;
}

function mergeBuildings(
  a: Record<string, BuildingState>,
  b: Record<string, BuildingState>,
): Record<string, BuildingState> {
  const out: Record<string, BuildingState> = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id];
    const y = b[id];
    // A building is never downgraded on merge: whichever device bought it further up wins.
    out[id] = !x || !y ? (x ?? y) : x.level >= y.level ? x : y;
  }
  return out;
}

function mergeAchievements(a: AchievementState, b: AchievementState): AchievementState {
  const unlocked: AchievementState['unlocked'] = {};
  for (const id of new Set([...Object.keys(a.unlocked), ...Object.keys(b.unlocked)])) {
    const x = a.unlocked[id];
    const y = b.unlocked[id];
    // The higher tier wins; on a tie the earlier date, so "unlocked on" never moves forward.
    unlocked[id] = !x || !y ? (x ?? y) : x.tier !== y.tier ? (x.tier > y.tier ? x : y) : x.at <= y.at ? x : y;
  }
  const counters: AchievementState['counters'] = { ...a.counters };
  for (const [key, value] of Object.entries(b.counters) as Array<[AchievementCounter, number]>) {
    counters[key] = Math.max(counters[key] ?? 0, value);
  }
  let day: AchievementState['day'];
  if (a.day.date !== b.day.date) {
    day = a.day.date > b.day.date ? a.day : b.day;
  } else {
    // The same day on both devices: the lessons either one passed, each counted once.
    const ids = Array.from(new Set([...(a.day.ids ?? []), ...(b.day.ids ?? [])]));
    // Once either side knows the ids, `lessons` is their count; a count with no ids behind it
    // (an older version, which also counted repeats) is not trusted next to them.
    day =
      a.day.ids || b.day.ids
        ? { date: a.day.date, lessons: ids.length, ids }
        : { date: a.day.date, lessons: Math.max(a.day.lessons, b.day.lessons) };
  }
  return {
    unlocked,
    counters,
    holidays: Array.from(new Set([...a.holidays, ...b.holidays])),
    // The running combo belongs to this device's current session.
    combo: a.combo,
    day,
  };
}

/**
 * XP and coins earned only grow, and so does `coinsSpent`, so each merges with `max`; the balance
 * is then what was earned minus what was spent. Merging the balance itself with `max` would undo
 * every purchase, since every sync merges with the cloud copy from before it. Independent gains
 * made on two devices between syncs are still not summed — only the larger is kept.
 */
function mergeWallet(a: SaveFile['wallet'], b: SaveFile['wallet']): SaveFile['wallet'] {
  const earned = Math.max(a.coins + a.coinsSpent, b.coins + b.coinsSpent);
  const coinsSpent = Math.max(a.coinsSpent, b.coinsSpent);
  return { xp: Math.max(a.xp, b.xp), coins: earned - coinsSpent, coinsSpent };
}

/** The later claim day wins, with what was paid on it; on the same day the larger payout stays. */
function mergeDailyIncome(
  local: SaveFile,
  remote: SaveFile,
): Pick<SaveFile, 'dailyIncomeClaimedOn' | 'dailyIncomePaid'> {
  const l = local.dailyIncomeClaimedOn ?? '';
  const r = remote.dailyIncomeClaimedOn ?? '';
  if (l === r) {
    return { dailyIncomeClaimedOn: local.dailyIncomeClaimedOn, dailyIncomePaid: Math.max(local.dailyIncomePaid ?? 0, remote.dailyIncomePaid ?? 0) };
  }
  const winner = l > r ? local : remote;
  return { dailyIncomeClaimedOn: winner.dailyIncomeClaimedOn, dailyIncomePaid: winner.dailyIncomePaid ?? 0 };
}

export function mergeSaves(local: SaveFile, remote: SaveFile): SaveFile {
  // A reset made on a signed-in device wins over everything from before it: the side with the
  // older reset is discarded, not merged, or the progress the reset cleared would come back.
  // Settings and language stay per device either way.
  const localReset = local.resetAt ?? '';
  const remoteReset = remote.resetAt ?? '';
  if (localReset > remoteReset) return local;
  if (remoteReset > localReset) return { ...remote, language: local.language, settings: local.settings };

  const preferRemoteSettings = isLocalFresh(local);
  const buildings = mergeBuildings(local.city.buildings, remote.city.buildings);
  const levels: Record<string, number> = {};
  for (const [id, b] of Object.entries(buildings)) levels[id] = b.level;
  const streak = mergeStreaks(local.streak, remote.streak, getActivePerks(levels).streakFreeze);

  return {
    version: local.version,
    createdAt: local.createdAt < remote.createdAt ? local.createdAt : remote.createdAt,
    language: preferRemoteSettings ? remote.language : local.language,
    wallet: mergeWallet(local.wallet, remote.wallet),
    resetAt: local.resetAt,
    streak,
    lessons: mergeLessons(local.lessons, remote.lessons),
    items: mergeItems(local.items, remote.items),
    city: { buildings },
    historyRead: Array.from(new Set([...local.historyRead, ...remote.historyRead])),
    dialoguesRead: Array.from(new Set([...local.dialoguesRead, ...remote.dialoguesRead])),
    ...mergeDailyIncome(local, remote),
    achievements: mergeAchievements(local.achievements, remote.achievements),
    settings: preferRemoteSettings ? remote.settings : local.settings,
  };
}
