import { useEffect, useState } from 'react';
import { useT } from '@/i18n';
import { useLanguage } from '@/store/settings';
import { useAchievementStatuses, type AchievementUnlock } from '@/store/achievements';
import { resolveLocalized } from '@/content/schema';
import AchievementMedal from './AchievementMedal';
import AchievementReveal, { useRevealOpen } from './AchievementReveal';

// The ceremony opens once the screen's own count-up has had its moment.
const REVEAL_DELAY_MS = 1300;

/**
 * Everything one finished lesson or review unlocked, in one place: a card listing every medal
 * with the total up front ("3 new achievements · +60 coins"), and one ceremony that walks through
 * them. The unlocks were claimed before the screen opened, so nothing arrives afterwards as a
 * toast over it; the toasts also wait from the moment this mounts, not only while a ceremony is
 * open, so none can land in the second before the ceremony starts.
 */
export default function EarnedAchievements({ unlocks }: { unlocks: AchievementUnlock[] }) {
  const t = useT();
  const lang = useLanguage();
  const statuses = useAchievementStatuses();
  // Index of the unlock the ceremony shows, or null while it is closed.
  const [revealAt, setRevealAt] = useState<number | null>(null);
  const [pending, setPending] = useState(unlocks.length > 0);

  // Its own effect, without a "ran once" guard: under StrictMode the first timer is cleared by
  // the simulated unmount, and the second run has to be free to set it again.
  useEffect(() => {
    if (unlocks.length === 0) return;
    useRevealOpen.setState({ open: true });
    const timer = window.setTimeout(() => {
      setRevealAt(0);
      setPending(false);
    }, REVEAL_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      useRevealOpen.setState({ open: false });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (unlocks.length === 0) return null;

  const coins = unlocks.reduce((n, u) => n + u.coins, 0);
  // Tiers count, not medals: one medal that climbed two tiers is two achievements reached.
  const reached = unlocks.reduce((n, u) => n + (u.to - u.from), 0);

  return (
    <>
      <div className="card animate-rise-in">
        <p className="text-sm font-semibold">{t('result.achievements')}</p>
        <p className="mt-0.5 text-xs text-granite dark:text-birch/60">
          {t('result.achievements.count', { count: reached })} · +{coins} 🪙
          {pending ? ` · ${t('result.achievements.soon')}` : ''}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-3">
          {unlocks.map((u, i) => {
            const status = statuses.find((s) => s.achievement.id === u.id);
            if (!status) return null;
            return (
              <button
                key={u.id}
                onClick={() => setRevealAt(i)}
                title={resolveLocalized(status.achievement.name, lang)}
                className="flex w-20 flex-col items-center gap-1.5 rounded-xl p-1 transition-transform hover:scale-105"
              >
                <AchievementMedal status={{ ...status, tier: u.to }} size={52} showRing={false} />
                <span className="line-clamp-2 text-[11px] leading-tight text-granite dark:text-birch/70">
                  {resolveLocalized(status.achievement.name, lang)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {revealAt !== null && (
        <AchievementReveal unlocks={unlocks} startAt={revealAt} onClose={() => setRevealAt(null)} />
      )}
    </>
  );
}
