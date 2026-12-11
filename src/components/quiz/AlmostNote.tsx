import { useT } from '@/i18n';
import type { GradeResult } from '@/quiz/grading';

/**
 * What follows "Almost — check the spelling.": the spelling the learner should have typed, and,
 * when the only slip was a missing å, ä or ö, a reminder of those letters.
 */
export default function AlmostNote({ result }: { result: GradeResult }) {
  const t = useT();
  if (!result.almost) return null;
  return (
    <div className="mt-1 space-y-0.5 text-granite dark:text-birch/80">
      {result.spelling && (
        <p>
          {t('quiz.almost.spelling', { word: '' })}
          <span lang="sv" className="font-semibold">{result.spelling}</span>
        </p>
      )}
      {result.missingDiacritics && <p>{t('quiz.almost.diacritics')}</p>}
    </div>
  );
}
