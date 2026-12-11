import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { PartyPopper, RotateCcw } from 'lucide-react';
import { useT } from '@/i18n';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useLanguage } from '@/store/settings';
import { findNextOpenLesson, getLesson, lessonPath } from '@/content/registry';
import { useAllLessonProgress } from '@/store/progress';
import { resolveLocalized } from '@/content/schema';
import type { RewardResult } from '@/quiz/engine';
import { useWallet } from '@/store/wallet';
import { useCityBuildingLevels } from '@/store/city';
import { getBuildings, getEras } from '@/content/registry';
import { findBuyableBuilding, findSavingGoal } from '@/city/progress';
import { lessonsToEarn } from '@/city/economy';
import { fillCount } from '@/achievements/describe';
import { formatNumber } from '@/lib/format';
import { CoinProgress } from '@/components/city/MapBuildingPanel';
import { playFanfare, playSessionEnd } from '@/lib/sound';
import { useCountUp } from '@/lib/useCountUp';
import { useAchievementStatuses, type AchievementUnlock } from '@/store/achievements';
import AchievementMedal from '@/components/ui/AchievementMedal';
import AchievementReveal from '@/components/ui/AchievementReveal';

// The ceremony opens once the XP and coin count-up has had its moment.
const REVEAL_DELAY_MS = 1300;

// Where the coins of a perfect run land, relative to the coin figure (SPEC §11.6, 1.2 s max).
const COIN_THROWS = [
  [-90, -70],
  [-55, -110],
  [-20, -85],
  [15, -120],
  [50, -90],
  [85, -65],
  [-70, -30],
  [70, -35],
];

function CoinBurst() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
      {COIN_THROWS.map(([dx, dy], i) => (
        <span
          key={i}
          className="absolute -ml-2 -mt-2 animate-coin-fly text-base opacity-0"
          style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: `${150 + i * 40}ms` } as React.CSSProperties}
        >
          🪙
        </span>
      ))}
    </span>
  );
}

export default function ResultPage() {
  const { levelId = '', slug = '' } = useParams();
  const lessonId = `${levelId}/${slug}`;
  const location = useLocation();
  const navigate = useNavigate();
  const t = useT();
  const lang = useLanguage();
  const lesson = getLesson(lessonId);
  useDocumentTitle(
    lesson ? `${t('result.title')}: ${resolveLocalized(lesson.meta.title, lang)}` : t('result.title'),
  );
  const wallet = useWallet();
  const buildingLevels = useCityBuildingLevels();
  const lessonsProgress = useAllLessonProgress();
  // StrictMode runs mount effects twice in dev; without this the fanfare plays over itself.
  const celebrated = useRef(false);

  const navState = location.state as { reward?: RewardResult; unlocks?: AchievementUnlock[] } | null;
  const reward = navState?.reward;
  const unlocks = navState?.unlocks ?? [];
  const statuses = useAchievementStatuses();
  // Index of the unlock the ceremony shows, or null while it is closed.
  const [revealAt, setRevealAt] = useState<number | null>(null);
  const shownXp = useCountUp(reward?.xp ?? 0, { from: 0, duration: 900 });
  const shownCoins = useCountUp(reward?.coins ?? 0, { from: 0, duration: 900 });

  useEffect(() => {
    if (!reward) {
      navigate(`/lesson/${levelId}/${slug}`, { replace: true });
      return;
    }
    // The lesson is over: a fanfare if it was passed, a neutral chime if it wasn't. A run
    // that fell short still gets a sound — silence would read as a bug — but not a verdict.
    if (celebrated.current) return;
    celebrated.current = true;
    if (reward.passed) playFanfare(reward.perfect);
    else playSessionEnd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Its own effect, without the celebrated guard: under StrictMode the first timer is
  // cleared by the simulated unmount, and the second run has to be free to set it again.
  useEffect(() => {
    if (unlocks.length === 0) return;
    const timer = window.setTimeout(() => setRevealAt(0), REVEAL_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!reward) return null;

  // The next lesson still to do, not merely the next one in order — after a retry of an old
  // lesson, "next" leads back to where the learner actually is.
  const nextLesson = findNextOpenLesson((id) => Boolean(lessonsProgress[id]?.passed), lessonId);

  const affordable = findBuyableBuilding(getEras(), getBuildings(), buildingLevels, wallet.xp, wallet.coins);
  const affordableIsUpgrade = Boolean(affordable && (buildingLevels[affordable.id] ?? 0) > 0);
  // Nothing to buy yet: show what this lesson's coins went towards instead, so every result
  // ends with the city one step closer, not with silence.
  const goal = affordable ? undefined : findSavingGoal(getEras(), getBuildings(), buildingLevels, wallet.xp, wallet.coins);

  return (
    <div className="mx-auto max-w-md space-y-6 text-center">
      {reward.perfect && (
        <div className="animate-aurora-sweep text-sm font-semibold text-aurora">
          ✨ {t('result.perfect')}
        </div>
      )}

      <div className="card">
        <PartyPopper
          className={reward.passed ? 'mx-auto animate-bounce-in text-gold' : 'mx-auto text-granite'}
          size={40}
          aria-hidden="true"
        />
        <h1 className="mt-2 text-xl font-semibold">
          {reward.passed ? t('result.passed') : t('result.failed')}
        </h1>
        <p className="mt-1 text-sm text-granite dark:text-birch/70">
          {t('result.score')}: {reward.score}/{reward.total}
        </p>

        <div className="mt-4 flex justify-center gap-6">
          <div>
            <p className="text-2xl font-bold tabular-nums text-gold">+{shownXp}</p>
            <p className="text-xs text-granite dark:text-birch/60">{t('result.xpEarned')}</p>
          </div>
          <div className="relative">
            {reward.perfect && <CoinBurst />}
            <p className="text-2xl font-bold tabular-nums text-falu dark:text-gold">+{shownCoins}</p>
            <p className="text-xs text-granite dark:text-birch/60">{t('result.coinsEarned')}</p>
          </div>
        </div>

        {reward.passed && reward.xp === 0 && (
          <p className="mt-3 text-xs text-granite dark:text-birch/50">{t('result.rewardCapped')}</p>
        )}

        {affordable && (
          <Link
            to={`/city?building=${affordable.id}`}
            className="mt-4 block rounded-lg bg-gold/15 px-3 py-2 text-sm font-semibold text-falu dark:text-gold"
          >
            {t(affordableIsUpgrade ? 'result.canUpgrade' : 'result.canAfford')} «{resolveLocalized(affordable.name, lang)}» →
          </Link>
        )}

        {goal && (
          <Link
            to={`/city?building=${goal.building.id}`}
            className="mt-4 block space-y-1.5 rounded-lg bg-granite/5 px-3 py-2 text-left text-xs dark:bg-white/5"
          >
            <span className="flex justify-between gap-2 font-semibold">
              <span className="truncate">{t('result.goal', { name: resolveLocalized(goal.building.name, lang) })}</span>
              <span className="shrink-0 tabular-nums">
                {formatNumber(wallet.coins)} / {formatNumber(goal.cost)} 🪙
              </span>
            </span>
            <CoinProgress coins={wallet.coins} cost={goal.cost} />
            <span className="block text-granite dark:text-birch/60">
              {t('city.panel.toGo', { coins: formatNumber(goal.cost - wallet.coins) })} ·{' '}
              {fillCount(t('city.panel.lessons'), lessonsToEarn(goal.cost - wallet.coins), lang)}
            </span>
          </Link>
        )}
      </div>

      {unlocks.length > 0 && (
        <div className="card animate-rise-in">
          <p className="text-sm font-semibold">{t('result.achievements')}</p>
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
          <p className="mt-2 text-xs font-semibold text-falu dark:text-gold">
            +{unlocks.reduce((n, u) => n + u.coins, 0)} 🪙
          </p>
        </div>
      )}

      {revealAt !== null && (
        <AchievementReveal unlocks={unlocks} startAt={revealAt} onClose={() => setRevealAt(null)} />
      )}

      {/* Two columns from the tablet up: four buttons in one row of a 448px card squeezed two of
          them onto two lines. Every button fills its cell, so the grid reads as one block. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {reward.score < reward.total && (
          <Link
            to={`/lesson/${levelId}/${slug}/quiz`}
            replace
            className="btn border border-lingon/40 text-lingon hover:bg-lingon/10"
          >
            <RotateCcw size={16} aria-hidden="true" />
            {t('result.retry')}
          </Link>
        )}
        <Link to={`/lesson/${levelId}/${slug}`} className="btn-secondary">
          {t('result.backToLesson')}
        </Link>
        {nextLesson && (
          <Link to={lessonPath(nextLesson)} className="btn-primary">
            {t('result.nextLesson')}
          </Link>
        )}
        <Link to="/city" className="btn-secondary">
          {t('result.toCity')}
        </Link>
      </div>
    </div>
  );
}
