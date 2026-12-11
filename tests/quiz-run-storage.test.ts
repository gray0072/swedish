import { beforeEach, describe, expect, it } from 'vitest';
import type { Question } from '@/content/schema';
import type { QuizSession } from '@/quiz/engine';
import {
  QUIZ_RUN_KEY,
  buildSnapshot,
  clearQuizRun,
  loadQuizRun,
  saveQuizRun,
  sessionOf,
  type RunState,
} from '@/quiz/runStorage';

const q = (id: string): Question =>
  ({ id, type: 'true-false', prompt: { en: id, ru: id }, answer: true, difficulty: 1 }) as unknown as Question;

function session(answered: number, total = 4): QuizSession {
  return {
    lessonId: 'a/b',
    seed: 'a/b:1:1',
    attemptNumber: 1,
    questions: Array.from({ length: total }, (_, i) => q(`q${i}`)),
    results: Array.from({ length: answered }, (_, i) => ({ questionId: `q${i}`, correct: true })),
  };
}

const state = (over: Partial<RunState> = {}): RunState => ({
  index: 0,
  phase: 'answering',
  awaitingRetryDecision: false,
  isRetryAttempt: false,
  retriesLeft: 1,
  hintsLeft: 2,
  listeningOff: false,
  hint: null,
  ...over,
});

describe('quiz run snapshot', () => {
  it('resumes an answering question where it was, hint included', () => {
    const hint = { eliminated: [1], messageKey: 'quiz.hint.eliminated' as const, messageValue: '' };
    const snap = buildSnapshot(session(2), state({ index: 2, hint, hintsLeft: 1 }));
    expect(snap.index).toBe(2);
    expect(snap.hint).toEqual(hint);
    expect(snap.hintsLeft).toBe(1);
  });

  it('resumes a question whose retry was offered as that retry, with the retry already spent', () => {
    const snap = buildSnapshot(
      session(1),
      state({ index: 1, phase: 'feedback', awaitingRetryDecision: true, retriesLeft: 0 }),
    );
    expect(snap.index).toBe(1);
    expect(snap.isRetryAttempt).toBe(true);
    expect(snap.retriesLeft).toBe(0);
    expect(snap.results).toHaveLength(1);
  });

  it('moves past a question already answered, so it is never recorded twice', () => {
    const snap = buildSnapshot(session(2), state({ index: 1, phase: 'feedback', isRetryAttempt: true }));
    expect(snap.index).toBe(2);
    expect(snap.isRetryAttempt).toBe(false);
    expect(snap.results).toHaveLength(2);
  });

  it('points one past the end once the last answer is in', () => {
    const snap = buildSnapshot(session(4), state({ index: 3, phase: 'feedback' }));
    expect(snap.index).toBe(4);
  });
});

describe('quiz run storage', () => {
  beforeEach(() => sessionStorage.clear());

  it('round-trips a run and rebuilds the same session', () => {
    const s = session(2);
    saveQuizRun(buildSnapshot(s, state({ index: 2 })));
    const loaded = loadQuizRun('a/b');
    expect(loaded).not.toBeNull();
    expect(sessionOf(loaded!)).toEqual(s);
    expect(loaded!.index).toBe(2);
  });

  it('keeps its name under the app prefix', () => {
    expect(QUIZ_RUN_KEY.startsWith('swedish')).toBe(true);
  });

  it('ignores a run of another lesson, a stale one and garbage', () => {
    const now = Date.now();
    saveQuizRun(buildSnapshot(session(0), state(), now));
    expect(loadQuizRun('other/lesson', now)).toBeNull();
    expect(loadQuizRun('a/b', now + 25 * 60 * 60 * 1000)).toBeNull();
    sessionStorage.setItem(QUIZ_RUN_KEY, '{nope');
    expect(loadQuizRun('a/b')).toBeNull();
    sessionStorage.setItem(QUIZ_RUN_KEY, JSON.stringify({ v: 1, lessonId: 'a/b' }));
    expect(loadQuizRun('a/b')).toBeNull();
  });

  it('rejects a snapshot whose results run ahead of its index', () => {
    saveQuizRun(buildSnapshot(session(3), state({ index: 1 })));
    expect(loadQuizRun('a/b')).toBeNull();
  });

  it('clears', () => {
    saveQuizRun(buildSnapshot(session(0), state()));
    clearQuizRun();
    expect(loadQuizRun('a/b')).toBeNull();
  });
});
