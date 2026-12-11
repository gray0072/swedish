import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Flag, Lightbulb, RotateCcw, VolumeX } from 'lucide-react';
import type { LessonContent } from '@/content/loader';
import {
  createSession,
  recordResult,
  computeRewards,
  scaledPassScore,
  skipListening,
  type RewardResult,
} from '@/quiz/engine';
import { grade, type Answer, type GradeResult } from '@/quiz/grading';
import { resolveChoice, resolveLocalized, resolvePairNative, type Question, type StudyLanguage } from '@/content/schema';
import { useLanguage } from '@/store/settings';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/appStore';
import { useLessonProgress, usePreviousRunQuestionIds, useSelectionContext } from '@/store/progress';
import { usePerks } from '@/store/city';
import { claimPendingAchievements, type AchievementUnlock } from '@/store/achievements';
import { useStreak } from '@/store/wallet';
import { applyStreak } from '@/store/streak';
import { todayStr } from '@/store/persist';
import { buildHint, hasHint, type Hint } from '@/quiz/hints';
import { buildSnapshot, loadQuizRun, saveQuizRun, sessionOf } from '@/quiz/runStorage';
import { playCorrect, playIncorrect } from '@/lib/sound';
import { stopSpeaking } from '@/lib/tts';
import ProgressBar from '@/components/ui/ProgressBar';
import QuestionRenderer from './QuestionRenderer';
import AlmostNote from './AlmostNote';

type Phase = 'answering' | 'feedback';

export default function QuizRunner({
  lesson,
  onFinish,
}: {
  lesson: LessonContent;
  onFinish: (reward: RewardResult, unlocks: AchievementUnlock[]) => void;
}) {
  const t = useT();
  const lang = useLanguage();
  const progress = useLessonProgress(lesson.meta.id);
  const previousRunIds = usePreviousRunQuestionIds(lesson.meta.id);
  const selectionCtx = useSelectionContext(previousRunIds);
  const perks = usePerks();
  const streak = useStreak();
  const recordAttempt = useAppStore((s) => s.recordAttempt);
  const recordItemAnswer = useAppStore((s) => s.recordItemAnswer);

  // A run left by a reload resumes where it stopped (quiz/runStorage.ts); anything else starts
  // a new one. Read once per mount, like the session: the first save below overwrites it.
  const [resumed] = useState(() => loadQuizRun(lesson.meta.id));
  // Session is created once per mount — recreating on every render would reshuffle mid-quiz.
  const [session] = useState(() =>
    resumed ? sessionOf(resumed) : createSession(lesson, (progress?.attempts ?? 0) + 1, selectionCtx),
  );

  const [index, setIndex] = useState(resumed?.index ?? 0);
  const [phase, setPhase] = useState<Phase>('answering');
  const [draft, setDraft] = useState<Answer | null>(null);
  const [feedback, setFeedback] = useState<GradeResult | null>(null);
  // Retries are counted per RUN, not per question (SPEC §6.2). The rules always give one;
  // the city's retryToken perk adds more, so this is a budget rather than a boolean.
  const [retriesLeft, setRetriesLeft] = useState(() => resumed?.retriesLeft ?? 1 + perks.retryTokens);
  const [isRetryAttempt, setIsRetryAttempt] = useState(resumed?.isRetryAttempt ?? false);
  const [awaitingRetryDecision, setAwaitingRetryDecision] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  // Hint tokens are a per-run budget too, spent at most once per question.
  const [hintsLeft, setHintsLeft] = useState(() => resumed?.hintsLeft ?? perks.hintTokens);
  const [hint, setHint] = useState<Hint | null>(resumed?.hint ?? null);
  // "Can't listen now" holds until the end of this run; the session itself is reshaped.
  const [listeningOff, setListeningOff] = useState(resumed?.listeningOff ?? false);
  const canSkipListening = useMemo(
    () => lesson.pool.some((q) => q.type !== 'listen'),
    [lesson],
  );

  // A resumed run whose last answer was already given sits one past the end until it finishes.
  const question = session.questions[Math.min(index, session.questions.length - 1)];
  const isLast = index === session.questions.length - 1;

  const finishedRef = useRef(false);
  const finish = useCallback(() => {
    // Once only: a resumed run finishes from an effect, which StrictMode runs twice in dev.
    if (finishedRef.current) return;
    finishedRef.current = true;
    const reward = computeRewards(session, {
      baseXp: lesson.meta.xp.base,
      passScore: scaledPassScore(
        lesson.meta.quiz.passScore,
        session.questions.length,
        lesson.meta.quiz.questionsPerRun,
      ),
      totalQuestions: session.questions.length,
      alreadyPassedBefore: progress?.passed ?? false,
      // The streak moves when the attempt is recorded below; the bonus counts today's day in it.
      streakDays: applyStreak(streak, todayStr(), perks.streakFreeze).current,
      perkXpMultiplier: perks.xpMultiplier,
      perkCoinMultiplier: perks.coinMultiplier,
    });
    const finalReward = recordAttempt(
      lesson.meta.id,
      reward,
      session.questions.map((q) => q.id),
    );
    // Claimed here, synchronously, so the result screen can celebrate exactly what this
    // run earned — the app-wide watcher would otherwise grab them as toasts first.
    onFinish(finalReward, claimPendingAchievements());
  }, [session, lesson, progress, streak, perks, recordAttempt, onFinish]);

  // Keeps the resume point current. Runs after every step that changes it (the answer is
  // checked, the next question opens, a hint or retry is spent), never on unmount: leaving the
  // quiz on purpose clears the run in QuizPage, and a reload must find it intact.
  useEffect(() => {
    if (finishedRef.current) return;
    saveQuizRun(
      buildSnapshot(session, {
        index,
        phase,
        awaitingRetryDecision,
        isRetryAttempt,
        retriesLeft,
        hintsLeft,
        listeningOff,
        hint,
      }),
    );
  }, [session, index, phase, awaitingRetryDecision, isRetryAttempt, retriesLeft, hintsLeft, listeningOff, hint]);

  // Every question of a resumed run was already answered — only the finish is left.
  useEffect(() => {
    if (index >= session.questions.length) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  const resetQuestionState = useCallback(() => {
    setPhase('answering');
    setDraft(null);
    setFeedback(null);
    setIsRetryAttempt(false);
    setAwaitingRetryDecision(false);
    setHint(null);
    setResetTick((n) => n + 1);
  }, []);

  const finalizeAndAdvance = useCallback(() => {
    if (isLast) {
      finish();
      return;
    }
    setIndex((i) => i + 1);
    resetQuestionState();
  }, [isLast, finish, resetQuestionState]);

  const handleSkipListening = useCallback(() => {
    stopSpeaking();
    // The retry spent on this question bought nothing — give it back.
    if (isRetryAttempt) setRetriesLeft((n) => n + 1);
    skipListening(session, index, lesson.pool, selectionCtx);
    setListeningOff(true);
    // With no spare questions left, the listening tail is dropped and the run may be over.
    if (index >= session.questions.length) {
      finish();
      return;
    }
    resetQuestionState();
  }, [isRetryAttempt, session, index, lesson, selectionCtx, finish, resetQuestionState]);

  const handleCheck = useCallback(() => {
    if (!draft) return;
    const result = grade(question, draft);
    setFeedback(result);
    setPhase('feedback');
    if (result.correct) playCorrect();
    else playIncorrect();

    const offerRetry = !result.correct && retriesLeft > 0 && !isRetryAttempt;
    if (offerRetry) {
      setRetriesLeft((n) => n - 1);
      setAwaitingRetryDecision(true);
    } else {
      setAwaitingRetryDecision(false);
      recordResult(session, question.id, result, isRetryAttempt);
      recordItemAnswer(question.id, result.correct);
    }
  }, [draft, question, retriesLeft, isRetryAttempt, session, recordItemAnswer]);

  const handleHint = useCallback(() => {
    if (hintsLeft <= 0 || hint) return;
    const next = buildHint(question, lang);
    if (!next) return;
    setHint(next);
    setHintsLeft((n) => n - 1);
  }, [hintsLeft, hint, question, lang]);

  const handleRetry = useCallback(() => {
    setIsRetryAttempt(true);
    setAwaitingRetryDecision(false);
    setPhase('answering');
    setDraft(null);
    setFeedback(null);
    setResetTick((n) => n + 1);
  }, []);

  // Keyboard: Enter checks the current answer, or advances/retries once feedback is shown.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (phase === 'answering' && draft) handleCheck();
        else if (phase === 'feedback') {
          if (awaitingRetryDecision) handleRetry();
          else finalizeAndAdvance();
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, draft, awaitingRetryDecision, handleCheck, handleRetry, finalizeAndAdvance]);

  const wasJustOfferedRetry = phase === 'feedback' && awaitingRetryDecision;

  const promptPreview = useMemo(() => resolveLocalized(question.prompt, lang), [question, lang]);

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <span className="whitespace-nowrap text-sm font-medium text-granite dark:text-birch/60">
          {t('quiz.question')} {index + 1}/{session.questions.length}
        </span>
        <ProgressBar value={index + (phase === 'feedback' ? 1 : 0)} max={session.questions.length} />
        <span
          className={
            'flex shrink-0 items-center gap-1 text-xs font-semibold ' +
            (retriesLeft > 0 ? 'text-granite dark:text-birch/80' : 'font-normal text-granite/70 dark:text-birch/50')
          }
          title={retriesLeft > 0 ? t('quiz.secondChance.tip', { count: retriesLeft }) : t('quiz.secondChance.spentTip')}
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span aria-hidden="true">
            {retriesLeft > 0
              ? `${t('quiz.secondChance')}${retriesLeft > 1 ? ` ×${retriesLeft}` : ''}`
              : t('quiz.secondChance.spent')}
          </span>
          <span className="sr-only">
            {retriesLeft > 0 ? t('quiz.secondChance.tip', { count: retriesLeft }) : t('quiz.secondChance.spentTip')}
          </span>
        </span>
      </div>

      <div className="card" aria-live="polite">
        {/* A new question slides in; a retry of the same one does not (key is the id only). */}
        <div key={question.id} className="animate-rise-in">
          <QuestionRenderer
            key={`${question.id}-${resetTick}`}
            question={question}
            disabled={phase === 'feedback'}
            onChange={setDraft}
            resetKey={resetTick}
            eliminated={hint?.eliminated}
            verdict={
              phase === 'feedback' && feedback
                ? { correct: feedback.correct, reveal: !wasJustOfferedRetry }
                : null
            }
          />
        </div>

        {hint?.messageKey && (
          <p className="mt-3 flex animate-rise-in items-center gap-1.5 rounded-xl bg-gold/15 px-3 py-2 text-sm text-granite dark:text-birch/80">
            <Lightbulb size={14} className="shrink-0 text-gold" aria-hidden="true" />
            {t(hint.messageKey, { value: hint.messageValue })}
          </p>
        )}

        {phase === 'feedback' && feedback && (
          <div
            className={
              'mt-4 rounded-xl border p-3 text-sm ' +
              (feedback.correct
                ? 'animate-pop-in border-aurora/50 bg-aurora/15 text-pine dark:text-aurora'
                : 'animate-rise-in border-lingon/30 bg-lingon/10 text-lingon')
            }
          >
            <p className="font-semibold">
              {feedback.correct
                ? feedback.almost
                  ? t('quiz.almost')
                  : t('quiz.correct')
                : t('quiz.incorrect')}
            </p>
            <AlmostNote result={feedback} />
            {wasJustOfferedRetry && (
              <p className="mt-1 text-granite dark:text-birch/80">{t('quiz.retryOffer')}</p>
            )}
            {!feedback.correct && !wasJustOfferedRetry && (
              <p className="mt-1 text-granite dark:text-birch/80">
                {t('quiz.correctAnswerWas')}:{' '}
                <span lang={answerIsSwedish(question) ? 'sv' : undefined}>{answerPreview(question, lang, t)}</span>
              </p>
            )}
            {/* Shown after the first wrong answer too, so the retry is an informed one, and always on the reveal. */}
            {question.explanation && (
              <p className="mt-1 text-granite dark:text-birch/80">
                <span className="font-semibold">{t('quiz.explanation')}:</span>{' '}
                {resolveLocalized(question.explanation, lang)}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="sr-only">{promptPreview}</span>
        {phase === 'answering' && hintsLeft > 0 && !hint && hasHint(question) ? (
          <button
            type="button"
            onClick={handleHint}
            className="flex items-center gap-1.5 rounded-xl border border-gold/50 px-3 py-2 text-sm font-semibold text-granite hover:bg-gold/10 dark:text-birch/80"
          >
            <Lightbulb size={15} className="text-gold" aria-hidden="true" />
            {t('quiz.hint')}
            <span className="font-normal text-granite/70 dark:text-birch/50">
              {t('quiz.hint.left', { count: hintsLeft })}
            </span>
          </button>
        ) : phase === 'answering' &&
          question.type === 'listen' &&
          !listeningOff &&
          canSkipListening ? (
          <button
            type="button"
            onClick={handleSkipListening}
            className="flex items-center gap-1.5 rounded-xl border border-granite/25 px-3 py-2 text-sm font-semibold text-granite hover:bg-granite/10 dark:border-white/20 dark:text-birch/80"
          >
            <VolumeX size={15} aria-hidden="true" />
            {t('quiz.cantListen')}
          </button>
        ) : (
          <div />
        )}
        {phase === 'answering' ? (
          <button className="btn-primary" disabled={!draft} onClick={handleCheck}>
            <Check size={16} aria-hidden="true" />
            {t('quiz.check')}
          </button>
        ) : wasJustOfferedRetry ? (
          <button className="btn-primary" onClick={handleRetry}>
            {t('quiz.retry')}
          </button>
        ) : (
          <button className="btn-primary" onClick={finalizeAndAdvance}>
            {isLast ? t('quiz.finish') : t('quiz.next')}
            {isLast ? (
              <Flag size={16} aria-hidden="true" />
            ) : (
              <ArrowRight size={16} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/** Typed, gap and order answers are Swedish; a multiple-choice answer is when its choice is a plain string. */
function answerIsSwedish(question: Question): boolean {
  switch (question.type) {
    case 'type-answer':
    case 'gap':
    case 'order':
      return true;
    case 'mc':
    case 'listen':
      return typeof question.choices[question.answer] === 'string' && !/[Ѐ-ӿ]/.test(String(question.choices[question.answer]));
    default:
      return false;
  }
}

function answerPreview(question: Question, lang: StudyLanguage, t: ReturnType<typeof useT>): string {
  switch (question.type) {
    case 'mc':
    case 'listen': {
      const c = question.choices[question.answer];
      return typeof c === 'string' ? c : resolveLocalized(c, lang);
    }
    case 'type-answer':
    case 'gap':
      return question.answer[0];
    case 'true-false':
      return t(question.answer ? 'quiz.trueFalse.true' : 'quiz.trueFalse.false');
    case 'order':
      return question.answer.map((i) => resolveChoice(question.tokens[i], lang)).join(' ');
    case 'match':
      return question.pairs.map(([a, b]) => `${resolvePairNative(a, lang)} = ${resolvePairNative(b, lang)}`).join(', ');
  }
}
