import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getLesson } from '@/content/registry';
import { useT } from '@/i18n';
import { useLanguage } from '@/store/settings';
import { resolveLocalized } from '@/content/schema';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import type { RewardResult } from '@/quiz/engine';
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
  const lesson = getLesson(lessonId);
  useDocumentTitle(lesson ? `${t('quiz.title')}: ${resolveLocalized(lesson.meta.title, lang)}` : undefined);

  const handleFinish = useCallback(
    (reward: RewardResult, unlocks: AchievementUnlock[]) => {
      navigate(`/lesson/${levelId}/${slug}/result`, { state: { reward, unlocks }, replace: true });
    },
    [navigate, levelId, slug],
  );

  if (!lesson) {
    return <NotFoundPage message="notFound.lesson" linkTo="/tracks" linkLabel="home.browseTracks" />;
  }

  const handleQuit = async () => {
    const quit = await confirmDialog({
      title: t('quiz.confirmQuit.title'),
      message: t('quiz.confirmQuit'),
      confirmLabel: t('quiz.quit'),
      cancelLabel: t('quiz.confirmQuit.stay'),
      tone: 'danger',
    });
    if (quit) {
      navigate(`/lesson/${levelId}/${slug}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={handleQuit} className="btn-ghost min-h-11 px-4 text-xs sm:min-h-0">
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
