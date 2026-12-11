import { useCallback, useEffect, useRef } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import { getLesson } from '@/content/registry';
import { useT } from '@/i18n';
import { useLanguage } from '@/store/settings';
import { resolveLocalized } from '@/content/schema';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useAppStore } from '@/store/appStore';
import { Volume2, VolumeX } from 'lucide-react';
import type { RewardResult } from '@/quiz/engine';
import { clearQuizRun } from '@/quiz/runStorage';
import type { AchievementUnlock } from '@/store/achievements';
import QuizRunner from '@/components/quiz/QuizRunner';
import { confirmDialog } from '@/components/ui/Dialog';
import NotFoundPage from './NotFoundPage';

export default function QuizPage() {
  const { levelId = '', slug = '' } = useParams();
  const lessonId = `${levelId}/${slug}`;
  const navigate = useNavigate();
  const t = useT();
  const lang = useLanguage();
  const sound = useAppStore((s) => s.settings.sound);
  const setSound = useAppStore((s) => s.setSound);
  const lesson = getLesson(lessonId);
  useDocumentTitle(lesson ? `${t('quiz.title')}: ${resolveLocalized(lesson.meta.title, lang)}` : undefined);

  // While the quiz is on screen every way out asks first: the Quit button, the header links and
  // the browser's Back all go through the router and meet the blocker below; closing or
  // reloading the tab meets `beforeunload` (a reload then resumes the run — runStorage.ts).
  // The run finishing is the one exit that must not ask.
  const guardRef = useRef(true);
  const askingRef = useRef(false);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      guardRef.current && Boolean(lesson) && currentLocation.pathname !== nextLocation.pathname,
  );

  // The page component is reused when one quiz's address is swapped for another's.
  useEffect(() => {
    guardRef.current = true;
  }, [lessonId]);

  useEffect(() => {
    if (blocker.state !== 'blocked' || askingRef.current) return;
    askingRef.current = true;
    void confirmDialog({
      title: t('quiz.confirmQuit.title'),
      message: t('quiz.confirmQuit'),
      confirmLabel: t('quiz.quit'),
      cancelLabel: t('quiz.confirmQuit.stay'),
      tone: 'danger',
    }).then((quit) => {
      askingRef.current = false;
      if (quit) {
        guardRef.current = false;
        clearQuizRun();
        blocker.proceed();
      } else {
        blocker.reset();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new `blocker` object each render; only its state matters
  }, [blocker.state]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!guardRef.current || !lesson) return;
      e.preventDefault();
      // Older browsers show the prompt only when a return value is set.
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [lesson]);

  const handleFinish = useCallback(
    (reward: RewardResult, unlocks: AchievementUnlock[]) => {
      guardRef.current = false;
      clearQuizRun();
      navigate(`/lesson/${levelId}/${slug}/result`, { state: { reward, unlocks }, replace: true });
    },
    [navigate, levelId, slug],
  );

  if (!lesson) {
    return <NotFoundPage message="notFound.lesson" linkTo="/tracks" linkLabel="home.browseTracks" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        {/* The same setting as Settings → Sound: answer feedback, the result jingle and the city. */}
        <button
          type="button"
          onClick={() => setSound(!sound)}
          aria-label={sound ? t('quiz.sound.on') : t('quiz.sound.off')}
          title={sound ? t('quiz.sound.on') : t('quiz.sound.off')}
          className="btn-ghost flex min-h-11 min-w-11 items-center justify-center px-3"
        >
          {sound ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
        </button>
        {/* The blocker asks "leave the quiz?" — one confirmation for every way out. */}
        <button
          onClick={() => navigate(`/lesson/${levelId}/${slug}`)}
          className="btn-ghost min-h-11 px-4 text-xs sm:min-h-0"
        >
          {t('quiz.quit')}
        </button>
      </div>
      {/* key forces a full remount on lesson change — QuizRunner's session lives in a lazy
          useState initializer that only runs once, so without this a client-side navigation
          straight from one lesson's quiz to another's would keep the old session. */}
      <QuizRunner key={lesson.meta.id} lesson={lesson} onFinish={handleFinish} />
    </div>
  );
}
