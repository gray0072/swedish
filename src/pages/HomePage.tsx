import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { useT } from '@/i18n';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { SECONDARY_NAV } from '@/components/layout/secondaryNav';
import { useDueReviewCount, useNextReview } from '@/store/progress';
import NextReviewText from '@/components/ui/NextReviewText';
import WalletBar from '@/components/ui/WalletBar';
import PerkPanel from '@/components/city/PerkDisplay';
import NextLessonCard from '@/components/lesson/NextLessonCard';
import CityGoalCard from '@/components/city/CityGoalCard';

export default function HomePage() {
  const t = useT();
  const dueCount = useDueReviewCount();
  const nextReview = useNextReview();
  useDocumentTitle(null);

  return (
    <div className="space-y-6">
      <section className="card !bg-falu/5 dark:!bg-falu/10">
        <h1 className="text-2xl font-semibold sm:text-3xl">{t('home.hero.title')}</h1>
        <p className="mt-2 max-w-2xl text-sm text-granite dark:text-birch/70">
          {t('home.hero.subtitle')}
        </p>
      </section>

      <WalletBar />
      <PerkPanel />

      <div className="grid gap-4 sm:grid-cols-2">
        <NextLessonCard />

        <Link to="/review" className="card card-hover block hover:border-falu/40">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-granite dark:text-birch/50">
            <RotateCcw size={13} aria-hidden="true" /> {t('home.dueReviews.title')}
          </p>
          {dueCount > 0 ? (
            <>
              <p className="mt-1 text-lg font-semibold">
                {dueCount} {t('home.dueReviews.count', { count: dueCount })}
              </p>
              <span className="mt-1 inline-block text-sm font-semibold text-falu dark:text-gold">
                {t('home.dueReviews.cta')} →
              </span>
            </>
          ) : (
            <p className="mt-1 text-sm text-granite dark:text-birch/70">
              {/* A new learner has nothing to be "caught up" on: say what starts the deck. */}
              {nextReview.kind === 'none' ? t('home.dueReviews.empty') : <NextReviewText review={nextReview} />}
            </p>
          )}
        </Link>
      </div>

      <CityGoalCard />

      {/* The way in to what the header does not carry — the reference (`secondaryNav.ts`) —
          repeated here so it is reachable from the first screen and not only from Topics. */}
      <div className="flex flex-wrap justify-center gap-x-4 text-center text-sm font-semibold text-falu dark:text-gold">
        <Link to="/tracks" className="tap-link hover:underline">
          {t('home.browseTracks')} →
        </Link>
        {SECONDARY_NAV.map(({ to, key }) => (
          <Link key={to} to={to} className="tap-link hover:underline">
            {t(key)} →
          </Link>
        ))}
      </div>
    </div>
  );
}
