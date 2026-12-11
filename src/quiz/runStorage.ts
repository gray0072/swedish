import type { Question } from '@/content/schema';
import type { Hint } from './hints';
import type { QuizSession, SessionQuestionResult } from './engine';

/**
 * The run in progress, kept in `sessionStorage` so a reload (or the browser discarding the tab
 * and restoring it) resumes the same question set instead of drawing a new one. Without it every
 * answer already written into the SRS deck would be followed by a different run.
 *
 * Why the questions are stored and not re-derived from the seed: the draw weighs questions by
 * their SRS stats, and every answered question changes those stats — the same seed would yield
 * another set after the first answer. The seed is kept only for `skipListening`'s replacements.
 *
 * The snapshot is normalised to question boundaries (see `buildSnapshot`), so a resumed run
 * never records an answer twice: a question whose result is already in `results` is not asked
 * again. One slot, cleared when the run finishes or is quit; sessionStorage is per tab and the
 * name carries the app prefix (AGENTS.md, "Shared origin").
 */
export const QUIZ_RUN_KEY = 'swedish-quiz-run';

/** A run older than this is not offered again — a day-old tab is a new sitting. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface QuizRunSnapshot {
  v: 1;
  savedAt: number;
  lessonId: string;
  seed: string;
  attemptNumber: number;
  questions: Question[];
  results: SessionQuestionResult[];
  /** Question to show next; equal to `questions.length` when every question is answered. */
  index: number;
  /** The question at `index` is being answered again after a wrong first try. */
  isRetryAttempt: boolean;
  retriesLeft: number;
  hintsLeft: number;
  listeningOff: boolean;
  /** The hint already spent on the question at `index`, if any. */
  hint: Hint | null;
}

/** The runner's live state, as far as it matters to a resume. */
export interface RunState {
  index: number;
  phase: 'answering' | 'feedback';
  awaitingRetryDecision: boolean;
  isRetryAttempt: boolean;
  retriesLeft: number;
  hintsLeft: number;
  listeningOff: boolean;
  hint: Hint | null;
}

/**
 * Reduces the live state to a resume point:
 * - answering: the same question, same attempt, same hint;
 * - feedback after a wrong first try (retry offered): the same question as a retry — the retry
 *   is already spent from `retriesLeft`, and nothing has been recorded for it yet;
 * - feedback after a final answer: that answer is already in `results` and the SRS, so the
 *   resume point is the next question (past the end: the run is over and finishes on load).
 */
export function buildSnapshot(session: QuizSession, state: RunState, now = Date.now()): QuizRunSnapshot {
  let { index, isRetryAttempt, hint } = state;
  if (state.phase === 'feedback') {
    if (state.awaitingRetryDecision) {
      isRetryAttempt = true;
      hint = null;
    } else {
      index += 1;
      isRetryAttempt = false;
      hint = null;
    }
  }
  return {
    v: 1,
    savedAt: now,
    lessonId: session.lessonId,
    seed: session.seed,
    attemptNumber: session.attemptNumber,
    questions: session.questions,
    results: session.results,
    index,
    isRetryAttempt,
    retriesLeft: state.retriesLeft,
    hintsLeft: state.hintsLeft,
    listeningOff: state.listeningOff,
    hint,
  };
}

export function sessionOf(snapshot: QuizRunSnapshot): QuizSession {
  return {
    lessonId: snapshot.lessonId,
    seed: snapshot.seed,
    attemptNumber: snapshot.attemptNumber,
    questions: snapshot.questions,
    results: snapshot.results,
  };
}

export function saveQuizRun(snapshot: QuizRunSnapshot): void {
  try {
    sessionStorage.setItem(QUIZ_RUN_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage full or unavailable: the run simply cannot resume after a reload.
  }
}

export function clearQuizRun(): void {
  try {
    sessionStorage.removeItem(QUIZ_RUN_KEY);
  } catch {
    // nothing stored, nothing to clear
  }
}

/** The stored run for this lesson, or null — absent, foreign, stale or malformed. */
export function loadQuizRun(lessonId: string, now = Date.now()): QuizRunSnapshot | null {
  try {
    const raw = sessionStorage.getItem(QUIZ_RUN_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<QuizRunSnapshot>;
    if (
      s.v !== 1 ||
      s.lessonId !== lessonId ||
      typeof s.savedAt !== 'number' ||
      now - s.savedAt > MAX_AGE_MS ||
      !Array.isArray(s.questions) ||
      s.questions.length === 0 ||
      !Array.isArray(s.results) ||
      typeof s.index !== 'number' ||
      s.index < 0 ||
      s.index > s.questions.length ||
      s.results.length > s.index ||
      typeof s.retriesLeft !== 'number' ||
      typeof s.hintsLeft !== 'number' ||
      typeof s.seed !== 'string' ||
      typeof s.attemptNumber !== 'number'
    ) {
      return null;
    }
    return { listeningOff: false, isRetryAttempt: false, hint: null, ...s } as QuizRunSnapshot;
  } catch {
    return null;
  }
}
