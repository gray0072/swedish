import { Suspense, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, BookOpen, Home, Landmark, RotateCcw, Settings as SettingsIcon, type LucideIcon } from 'lucide-react';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/appStore';
import { useCloudSync } from '@/store/useCloudSync';
import { useCloudSyncStatusStore } from '@/store/cloudSyncStatus';
import { useApplyUpdateWhenIdle } from '@/lib/appUpdate';
import { useDueReviewCount } from '@/store/progress';
import { usePerks } from '@/store/city';
import { useLanguage, useSettings } from '@/store/settings';
import DalaHorse from '@/components/ui/DalaHorse';
import AchievementToasts from '@/components/ui/AchievementToasts';
import { DialogHost } from '@/components/ui/Dialog';
import { Flag } from '@/components/ui/Flag';
import { LanguageMenu } from '@/components/ui/LanguagePicker';

function PageLoading() {
  return (
    <div className="flex justify-center py-16">
      <DalaHorse spin className="h-16 w-auto opacity-70" />
    </div>
  );
}

function useThemeEffect() {
  const theme = useSettings().theme;
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const wantsDark =
        theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.classList.toggle('dark', wantsDark);
      root.setAttribute('data-theme', theme === 'system' ? '' : theme);
    };
    apply();
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme]);
}

/** The document's `lang` follows the interface language, so assistive tech and the browser pick the right voice, hyphenation and quotes. Swedish passages carry their own `lang="sv"`. */
function useDocumentLanguage() {
  const lang = useLanguage();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
}

/**
 * The GitHub mark, inlined rather than taken from `lucide-react`: its brand icons are
 * deprecated upstream and due to be removed in v1.0. One path, `currentColor`, so it picks up
 * the header's text colour in both themes exactly like the nav icons do.
 */
function GithubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

const REPO_URL = 'https://github.com/gray0072/swedish';

/**
 * The header and the mobile bar carry six items: the core loop (home → topics → city), the two
 * places a learner returns to every day — review, with its due count — and stats, then
 * settings. A seventh, the reference, does not fit a 390px bar next to Russian labels
 * ("Повторение", "Статистика"), so it stays linked from Home and Topics (`secondaryNav.ts`).
 * One list serves the desktop row and the mobile bar.
 */
interface NavItem {
  to: string;
  icon: LucideIcon;
  key: 'nav.home' | 'nav.tracks' | 'nav.review' | 'nav.city' | 'nav.stats' | 'nav.settings';
  end: boolean;
  /** Shows the number of words due for review as a badge. */
  badge?: boolean;
}

const navItems: NavItem[] = [
  { to: '/', icon: Home, key: 'nav.home', end: true },
  { to: '/tracks', icon: BookOpen, key: 'nav.tracks', end: false },
  { to: '/review', icon: RotateCcw, key: 'nav.review', end: false, badge: true },
  { to: '/city', icon: Landmark, key: 'nav.city', end: false },
  { to: '/stats', icon: BarChart3, key: 'nav.stats', end: false },
  { to: '/settings', icon: SettingsIcon, key: 'nav.settings', end: false },
];

/** A quiz run is on screen — nothing in the header should lead away from it silently. */
const QUIZ_ROUTE = /^\/lesson\/[^/]+\/[^/]+\/quiz$/;

/** The due-words count on the Review tab; nothing at 0. */
function DueBadge({ count }: { count: number }) {
  const t = useT();
  if (count <= 0) return null;
  return (
    <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-falu px-1 text-center text-[10px] font-bold leading-4 text-birch lg:static lg:ml-0.5">
      <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
      <span className="sr-only">{`${count} ${t('home.dueReviews.count', { count })}`}</span>
    </span>
  );
}

export default function AppShell() {
  useThemeEffect();
  useDocumentLanguage();
  const t = useT();
  const { pathname } = useLocation();
  const claimDailyIncome = useAppStore((s) => s.claimDailyIncome);
  const dailyIncomePerk = Math.round(usePerks().dailyIncome);
  // Runs the actual sync effect once at the app root, independent of route changes.
  // SettingsPage shows status/controls via useCloudSyncStatus(), not this hook.
  useCloudSync();
  useApplyUpdateWhenIdle(pathname);
  const dueCount = useDueReviewCount();

  const initialSyncDone = useCloudSyncStatusStore((s) => s.initialSyncDone);

  // Waits for the first cloud sync: paying on a stale local copy (an idle device) would pay the
  // daily income twice across devices. Without an account, or once the sync fails or times out,
  // it runs at once. Opening the app does NOT start a streak day — only a finished lesson quiz
  // or review does (appStore.recordAttempt / ReviewPage), so a fresh learner sees no streak.
  useEffect(() => {
    if (!initialSyncDone) return;
    // Pays the dailyIncome perk on the first visit of the day (SPEC §8.4). Idempotent: the store
    // stamps the date when it pays, and pays only once a day. A day with no income building pays
    // nothing and stamps nothing, so building one later the same day re-runs this (the perk total
    // is a dependency) and pays then.
    claimDailyIncome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSyncDone, dailyIncomePerk]);

  return (
    <div className="min-h-screen">
      <div className="swedish-flag-rule" aria-hidden="true" />
      <header className="border-b border-granite/15 bg-birch/90 backdrop-blur dark:border-white/10 dark:bg-midnight/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <NavLink to="/" className="flex min-h-11 items-center gap-2 font-display text-xl font-semibold">
            <Flag code="se" className="h-4" />
            {t('app.title' as never)}
          </NavLink>
          <nav className="hidden gap-1 lg:flex">
            {navItems.map(({ to, icon: Icon, key, end, badge }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ' +
                  (isActive
                    ? 'bg-falu/10 text-falu dark:bg-falu/20 dark:text-gold'
                    : 'text-granite hover:bg-granite/10 dark:text-birch/70 dark:hover:bg-white/10')
                }
              >
                <Icon size={16} aria-hidden="true" />
                {t(key)}
                {badge && <DueBadge count={dueCount} />}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {/* The study language is not switched mid-quiz: it would change the questions' wording under the learner. */}
            {!QUIZ_ROUTE.test(pathname) && <LanguageMenu />}
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label={t('nav.repo')}
              title={t('nav.repo')}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-granite transition-colors hover:bg-granite/10 hover:text-falu dark:text-birch/70 dark:hover:bg-white/10 dark:hover:text-gold"
            >
              <GithubMark />
            </a>
          </div>
        </div>
        <nav className="flex justify-between border-t border-granite/10 lg:hidden">
          {navItems.map(({ to, icon: Icon, key, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                'flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-px py-2 text-[10px] font-medium min-[380px]:text-[10.5px] ' +
                (isActive ? 'text-falu dark:text-gold' : 'text-granite dark:text-birch/60')
              }
            >
              <span className="relative">
                <Icon size={18} aria-hidden="true" />
                {badge && <DueBadge count={dueCount} />}
              </span>
              {t(key)}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        {/* Keyed by path so every page change replays a short rise-in. */}
        <div key={pathname} className="animate-rise-in">
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
      <AchievementToasts />
      <DialogHost />
    </div>
  );
}
