import type { ReactNode } from 'react';
import { useT } from '@/i18n';
import { useLanguage } from '@/store/settings';
import type { RewardResult } from '@/quiz/engine';

/**
 * "How was this calculated?" — the reward formula (SPEC §6.3) one line per factor, from the
 * same `RewardBreakdown` the store paid out of, so the lines always multiply to the figure
 * above them. A factor that did nothing this run is dimmed, not hidden: a learner who sees
 * "City perks ×1" and "Streak bonus ×1" learns that those exist and what they could add.
 */
export default function RewardBreakdown({
  reward,
  achievementCoins,
}: {
  reward: RewardResult;
  achievementCoins: number;
}) {
  const t = useT();
  const lang = useLanguage();
  const b = reward.breakdown;
  const num = new Intl.NumberFormat(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 2 });
  const times = (n: number) => `×${num.format(n)}`;

  const Row = ({ label, value, dim = false, strong = false }: { label: ReactNode; value: ReactNode; dim?: boolean; strong?: boolean }) => (
    <div
      className={
        'flex items-baseline justify-between gap-3 py-1 ' +
        (strong ? 'border-t border-granite/20 pt-1.5 font-semibold dark:border-white/15 ' : '') +
        (dim ? 'text-granite/70 dark:text-birch/50' : '')
      }
    >
      <dt>{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  );

  const paidXp = reward.xp;
  const paidCoins = reward.coins + achievementCoins;

  return (
    <details className="group mt-4 rounded-xl border border-granite/20 text-left text-sm dark:border-white/15">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
        {t('result.how.title')}
        <span aria-hidden="true" className="text-granite transition-transform group-open:rotate-180 dark:text-birch/60">
          ▾
        </span>
      </summary>
      <dl className="space-y-0 border-t border-granite/15 px-3 py-2 text-xs dark:border-white/10">
        <Row label={t('result.how.base')} value={`${num.format(b.baseXp)} XP`} />
        <Row
          label={t('result.how.score', { score: num.format(reward.score), total: reward.total })}
          value={times(b.scoreShare)}
        />
        <Row label={t('result.how.repeat')} value={times(b.repeatMultiplier)} dim={b.repeatMultiplier === 1} />
        <Row label={t('result.how.perfect')} value={times(b.perfectMultiplier)} dim={b.perfectMultiplier === 1} />
        <Row label={t('result.how.perks')} value={times(b.perkXpMultiplier)} dim={b.perkXpMultiplier === 1} />
        <Row
          label={t('result.how.streak', { days: b.streakDays })}
          value={times(b.streakMultiplier)}
          dim={b.streakMultiplier === 1}
        />
        {reward.passed ? (
          <Row label={t('result.how.xp')} value={`${num.format(b.xp)} XP`} strong />
        ) : (
          <Row label={t('result.how.failed', { need: num.format(reward.passScore), total: reward.total })} value="0 XP" strong />
        )}

        <Row label={t('result.how.coinRate', { rate: num.format(b.coinsPerXp) })} value={`${num.format(b.xp * b.coinsPerXp)} 🪙`} dim={!reward.passed} />
        <Row label={t('result.how.coinPerks')} value={times(b.perkCoinMultiplier)} dim={b.perkCoinMultiplier === 1} />
        <Row label={t('result.how.coins')} value={`${num.format(b.coins)} 🪙`} strong />

        {reward.capped && (
          <Row label={t('result.how.capped')} value={`0 XP · 0 🪙`} />
        )}
        {achievementCoins > 0 && (
          <Row label={t('result.how.achievements')} value={`+${num.format(achievementCoins)} 🪙`} />
        )}
        <Row
          label={t('result.how.total')}
          value={`+${num.format(paidXp)} XP · +${num.format(paidCoins)} 🪙`}
          strong
        />
      </dl>
    </details>
  );
}
