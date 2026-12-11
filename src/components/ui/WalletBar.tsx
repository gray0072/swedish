import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Flame, Info, Snowflake, Star } from 'lucide-react';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/appStore';
import { useStreak, useWallet } from '@/store/wallet';
import { visibleStreak } from '@/store/streak';
import { usePerks } from '@/store/city';
import { formatNumber } from '@/lib/format';
import { todayStr } from '@/store/persist';
import { useCountUp } from '@/lib/useCountUp';
import { STREAK } from '@/city/economy';

/** A wallet figure that counts to its new value and swells once as it does. */
function Counter({ value }: { value: number }) {
  const shown = useCountUp(value);
  return (
    <dd className={'inline-block text-sm font-semibold' + (shown !== value ? ' animate-bump' : '')}>
      {formatNumber(shown)}
    </dd>
  );
}

/**
 * The learner's current resources, shown identically on the home screen and the city map so
 * "what do I have" never depends on which page you happen to be on.
 */
export default function WalletBar({ heading = false }: { heading?: boolean }) {
  const t = useT();
  const wallet = useWallet();
  const streak = useStreak();
  const streakDays = visibleStreak(streak, todayStr());
  const perks = usePerks();
  const claimedOn = useAppStore((s) => s.dailyIncomeClaimedOn);
  const paidToday = useAppStore((s) => s.dailyIncomePaid);
  const [freezeHelpOpen, setFreezeHelpOpen] = useState(false);

  const dailyIncome = Math.round(perks.dailyIncome);
  const claimedToday = claimedOn === todayStr();
  // "Collected" names what was actually paid, never today's perk total: an upgrade or a building
  // built after the payout would otherwise show coins that were not paid. A claim with no paid
  // amount on record (a save from before it was stored) shows nothing rather than a guess.
  const collectedToday = claimedToday && paidToday > 0;
  const freezeHelp = t('wallet.freezes.help', { max: STREAK.maxFreezes + perks.streakFreeze });

  return (
    <section className="card !bg-falu/5 dark:!bg-falu/10">
      {heading && (
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-granite dark:text-birch/50">
          {t('wallet.title')}
        </h2>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <dl className="contents">
        <div className="flex items-center gap-1.5">
          <Star size={15} className="text-gold" aria-hidden="true" />
          <Counter value={wallet.xp} />
          {' '}
          <dt className="text-sm text-granite dark:text-birch/60">{t('wallet.xp')}</dt>
        </div>

        <div className="flex items-center gap-1.5">
          <span aria-hidden="true">🪙</span>
          <Counter value={wallet.coins} />
          {' '}
          <dt className="text-sm text-granite dark:text-birch/60">{t('wallet.coins', { count: wallet.coins })}</dt>
        </div>

        {streakDays > 0 && (
          <Link to="/stats" className="flex items-center gap-1.5 hover:underline">
            <Flame size={15} className="text-falu dark:text-gold" aria-hidden="true" />
            <dd className="text-sm font-semibold">{streakDays}</dd>{' '}
            <dt className="text-sm text-granite dark:text-birch/60">{t('wallet.streak', { count: streakDays })}</dt>
          </Link>
        )}

        {streak.freezesAvailable > 0 && (
          <div className="flex items-center gap-1.5" title={freezeHelp}>
            <Snowflake size={15} className="text-blue-flag dark:text-aurora" aria-hidden="true" />
            <dd className="text-sm font-semibold">{streak.freezesAvailable}</dd>{' '}
            <dt className="text-sm text-granite dark:text-birch/60">
              {t('wallet.freezes', { count: streak.freezesAvailable })}
            </dt>
          </div>
        )}
      </dl>

      {/* Outside the <dl>: a button is not allowed between its dt/dd groups. */}
      {streak.freezesAvailable > 0 && (
        <button
          type="button"
          aria-label={t('wallet.freezes.helpLabel')}
          title={freezeHelp}
          aria-expanded={freezeHelpOpen}
          onClick={() => setFreezeHelpOpen((open) => !open)}
          className="relative -ml-3 inline-flex h-5 w-5 items-center justify-center rounded-full text-granite after:absolute after:-inset-3 after:content-[''] hover:text-falu dark:text-birch/60 dark:hover:text-gold"
        >
          <Info size={14} aria-hidden="true" />
        </button>
      )}
      </div>

      {streak.freezesAvailable > 0 && freezeHelpOpen && (
        <p className="mt-2 text-xs text-granite dark:text-birch/60" role="note">
          {freezeHelp}
        </p>
      )}

      {/* Waiting until the first payout of the day; afterwards what that payout really was. */}
      {dailyIncome > 0 && (collectedToday || !claimedToday) && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-granite dark:text-birch/60">
          <CalendarCheck size={13} className="text-pine dark:text-aurora" aria-hidden="true" />
          {collectedToday
            ? t('wallet.dailyIncome.collected', { coins: paidToday })
            : t('wallet.dailyIncome.pending', { coins: dailyIncome })}
        </p>
      )}
    </section>
  );
}
