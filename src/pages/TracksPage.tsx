import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useT } from '@/i18n';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { SECONDARY_NAV } from '@/components/layout/secondaryNav';
import { useLanguage } from '@/store/settings';
import { getTracks, getLessonsForLevel } from '@/content/registry';
import { resolveLocalized } from '@/content/schema';
import { useAllLessonProgress } from '@/store/progress';
import ProgressBar from '@/components/ui/ProgressBar';
import CourseIcon from '@/components/lesson/CourseIcon';

export default function TracksPage() {
  const t = useT();
  useDocumentTitle(t('nav.tracks'));
  const lang = useLanguage();
  const tracks = getTracks();
  const lessonsProgress = useAllLessonProgress();

  // Open on the first course that still has lessons to pass, not on the top of a long list
  // of finished ones. Chosen once, when the page opens; the very first course needs no scroll.
  const [focusLevelId] = useState(() => {
    const levels = tracks.flatMap((track) => track.levels);
    const open = levels.find((level) =>
      getLessonsForLevel(level.id).some((l) => !lessonsProgress[l.meta.id]?.passed),
    );
    return open && open !== levels[0] ? open.id : null;
  });
  useEffect(() => {
    if (!focusLevelId) return;
    // One frame for the cards to lay out before scrolling to one of them.
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`course-${focusLevelId}`)?.scrollIntoView({ block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, for the course the page was opened with
  }, []);

  return (
    <div className="space-y-8">
      {/* Review, stats and the reference used to be header tabs; the header could not hold
          seven of them, so they live here — next to the reference link that was already here
          (`secondaryNav.ts`). */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-semibold">{t('tracks.title')}</h1>
        <nav className="flex flex-wrap items-center gap-x-4">
          {SECONDARY_NAV.map(({ to, icon: Icon, key }) => (
            <Link
              key={to}
              to={to}
              className="tap-link gap-1.5 text-sm font-semibold text-falu hover:underline dark:text-gold"
            >
              <Icon size={15} aria-hidden="true" />
              {t(key)}
            </Link>
          ))}
        </nav>
      </div>
      {tracks.map((track) => (
        <section key={track.id}>
          <h2 className="mb-1 text-lg font-semibold">{resolveLocalized(track.title, lang)}</h2>
          {track.note && (
            <p className="mb-3 text-xs text-granite dark:text-birch/50">
              {resolveLocalized(track.note, lang)}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {track.levels.map((level, index) => {
              const lessons = getLessonsForLevel(level.id);
              const passed = lessons.filter((l) => lessonsProgress[l.meta.id]?.passed).length;
              return (
                <Link
                  key={level.id}
                  id={`course-${level.id}`}
                  to={`/tracks/${track.id}/${level.id}`}
                  className="card card-hover block animate-rise-in hover:border-falu/40"
                  style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
                >
                  <div className="flex items-center gap-3">
                    <CourseIcon levelId={level.id} />
                    <div className="min-w-0">
                      <p className="font-semibold">{resolveLocalized(level.title, lang)}</p>
                      <p className="mt-0.5 text-xs text-granite dark:text-birch/60">
                        {passed > 0 ? `${passed} / ${lessons.length}` : lessons.length}{' '}
                        {t('level.lessonsCount', { count: lessons.length })}
                      </p>
                    </div>
                  </div>
                  {lessons.length > 0 && (
                    <div className="mt-2">
                      <ProgressBar value={passed} max={lessons.length} />
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
