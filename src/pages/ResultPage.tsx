import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { PartyPopper, RotateCcw, Target } from 'lucide-react';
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
import { findBuyableBuildings, findSavingGoal } from '@/city/progress';
import { lessonsToEarn, REWARDS } from '@/city/economy';
import { fillCount } from '@/achievements/describe';
import { formatNumber } from '@/lib/format';
import { CoinProgress } from '@/components/city/MapBuildingPanel';
import { playFanfare, playSessionEnd } from '@/lib/sound';
import { useCountUp } from '@/lib/useCountUp';
import type { AchievementUnlock } from '@/store/achievements';
import EarnedAchievements from '@/components/ui/EarnedAchievements';
import RewardBreakdown from '@/components/quiz/RewardBreakdown';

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
  // A state saved by an older build has no `breakdown`: it is treated like no state at all.
  const reward = navState?.reward?.breakdown ? navState.reward : undefined;
  const unlocks = navState?.unlocks ?? [];
  // Coins the achievements of this run paid: they are in the wallet by the time this opens, so
  // the headline counts them — otherwise the wallet grows by more than the screen says.
  const achievementCoins = unlocks.reduce((n, u) => n + u.coins, 0);
  const totalCoins = (reward?.coins ?? 0) + achievementCoins;
  const shownXp = useCountUp(reward?.xp ?? 0, { from: 0, duration: 900 });
  const shownCoins = useCountUp(totalCoins, { from: 0, duration: 900 });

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

  if (!reward) return null;

  // The next lesson still to do, not merely the next one in order — after a retry of an old
  // lesson, "next" leads back to where the learner actually is.
  const nextLesson = findNextOpenLesson((id) => Boolean(lessonsProgress[id]?.passed), lessonId);

  const buyable = findBuyableBuildings(getEras(), getBuildings(), buildingLevels, wallet.xp, wallet.coins);
  const affordable = buyable[0];
  const affordableIsUpgrade = Boolean(affordable && (buildingLevels[affordable.id] ?? 0) > 0);
  // One building reads "You can now build «Hut»"; several name the first few and say how many
  // more, and the link opens the city on the first — "Hut" alone would hide the other choices.
  const NAMES_SHOWN = 3;
  const buyableNames = buyable.slice(0, NAMES_SHOWN).map((b) => `«${resolveLocalized(b.name, lang)}»`).join(', ');
  const buyableMore = Math.max(0, buyable.length - NAMES_SHOWN);
  const buyableAllNew = buyable.every((b) => (buildingLevels[b.id] ?? 0) === 0);
  // Nothing to buy yet: show what this lesson's coins went towards instead, so every result
  // ends with the city one step closer, not with silence.
  const goal = affordable ? undefined : findSavingGoal(getEras(), getBuildings(), buildingLevels, wallet.xp, wallet.coins);

  const passed = reward.passed;
  // A failed run of a lesson that was passed before is practice, not a setback.
  const practice = !passed && reward.alreadyPassedBefore;
  const best = lessonsProgress[lessonId]?.bestScore ?? reward.score;
  const fractional = !Number.isInteger(reward.score);
  // Why the reward is what it is — always said when it is zero or cut.
  const why = !passed
    ? 'result.why.failed'
    : reward.capped
      ? 'result.why.capped'
      : reward.alreadyPassedBefore
        ? 'result.why.repeat'
        : null;

  const retryLink = (
    <Link
      key="retry"
      to={`/lesson/${levelId}/${slug}/quiz`}
      replace
      className={passed ? 'btn border border-lingon/40 text-lingon hover:bg-lingon/10' : 'btn-primary'}
    >
      <RotateCcw size={16} aria-hidden="true" />
      {t('result.retry')}
    </Link>
  );
  const nextLink = nextLesson && (
    <Link key="next" to={lessonPath(nextLesson)} className={passed ? 'btn-primary' : 'btn-secondary'}>
      {t('result.nextLesson')}
    </Link>
  );

  return (
    <div className="mx-auto max-w-md space-y-6 text-center">
      {reward.perfect && (
        <div className="animate-aurora-sweep text-sm font-semibold text-aurora">
          ✨ {t('result.perfect')}
        </div>
      )}

      <div className="card">
        {passed ? (
          <PartyPopper className="mx-auto animate-bounce-in text-gold" size={40} aria-hidden="true" />
        ) : (
          <Target className="mx-auto text-granite dark:text-birch/60" size={40} aria-hidden="true" />
        )}
        <h1 className="mt-2 text-xl font-semibold">
          {passed ? t('result.passed') : practice ? t('result.practice') : t('result.failed')}
        </h1>
        <p className="mt-1 text-sm text-granite dark:text-birch/70">
          {t('result.score')}: {reward.score}/{reward.total}
        </p>
        <p className="text-xs text-granite dark:text-birch/60">
          {passed
            ? t('result.passMark', { need: reward.passScore, total: reward.total })
            : practice
              ? `${t('result.needToPass', { need: reward.passScore, total: reward.total })} · ${t('result.best', { best, total: reward.total })}`
              : t('result.needToPass', { need: reward.passScore, total: reward.total })}
        </p>
        {fractional && <p className="mt-1 text-xs text-granite dark:text-birch/60">{t('result.partialNote')}</p>}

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

        {achievementCoins > 0 && (
          <p className="mt-2 text-xs text-granite dark:text-birch/60">
            {t('result.coinsSplit', { lesson: reward.coins, bonus: achievementCoins })}
          </p>
        )}

        {why && (
          <p className="mt-3 rounded-lg bg-granite/5 px-3 py-2 text-xs text-granite dark:bg-white/5 dark:text-birch/70" role="note">
            {t(why, {
              runs: REWARDS.dailyRewardedRunsPerLesson,
              percent: Math.round(REWARDS.repeatXpMultiplier * 100),
            })}
          </p>
        )}

        <RewardBreakdown reward={reward} achievementCoins={achievementCoins} />

        {affordable && (
          <Link
            to={`/city?building=${affordable.id}`}
            className="mt-4 block rounded-lg bg-gold/15 px-3 py-2 text-sm font-semibold text-falu dark:text-gold"
          >
            {buyable.length === 1
              ? `${t(affordableIsUpgrade ? 'result.canUpgrade' : 'result.canAfford')} «${resolveLocalized(affordable.name, lang)}»`
              : `${t(buyableAllNew ? 'result.canBuildMany' : 'result.canAffordMany')} ${buyableNames}${
                  buyableMore > 0 ? ` ${t('result.andMore', { count: buyableMore })}` : ''
                }`}{' '}
            →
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

      <EarnedAchievements unlocks={unlocks} />

      {/* Two columns from the tablet up: four buttons in one row of a 448px card squeezed two of
          them onto two lines. Every button fills its cell, so the grid reads as one block.
          The one primary button is the next step: Try again after a run that fell short,
          Next lesson after a pass. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(!passed || reward.score < reward.total) && retryLink}
        <Link to={`/lesson/${levelId}/${slug}`} className="btn-secondary">
          {t('result.backToLesson')}
        </Link>
        {nextLink}
        <Link to="/city" className="btn-secondary">
          {t('result.toCity')}
        </Link>
      </div>
    </div>
  );
}
