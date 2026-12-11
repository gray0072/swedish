import type { Question } from '@/content/schema';
import type { LessonContent } from '@/content/loader';
import { hashSeed, mulberry32, shuffle, weightedSample } from './prng';
import { capLemmaRepeats, selectQuestions, spaceOut, weightFor, type SelectionContext } from './selection';
import type { GradeResult } from './grading';
import { REWARDS } from '@/city/economy';

export interface SessionQuestionResult {
  questionId: string;
  correct: boolean;
  almost?: boolean;
  retried?: boolean;
}

export interface QuizSession {
  lessonId: string;
  seed: string;
  attemptNumber: number;
  questions: Question[];
  results: SessionQuestionResult[];
}

/**
 * For mc/listen, shuffle the choice order and remap the answer index for this session only.
 * Exported so any question-answering surface (quiz sessions, the review deck) can reuse it —
 * generated questions always author the correct choice first, so skipping this makes the
 * correct answer trivially "always option 1".
 */
export function prepareQuestion(question: Question, rng: () => number): Question {
  if (question.type === 'mc' || question.type === 'listen') {
    const order = shuffle(
      question.choices.map((_, i) => i),
      rng,
    );
    return {
      ...question,
      choices: order.map((i) => question.choices[i]),
      answer: order.indexOf(question.answer),
    } as Question;
  }
  return question;
}

export function createSession(
  lesson: LessonContent,
  attemptNumber: number,
  selectionCtx: SelectionContext,
): QuizSession {
  const seed = `${lesson.meta.id}:${attemptNumber}:${Date.now()}`;
  const rng = mulberry32(hashSeed(seed));
  const picked = selectQuestions(
    lesson.pool,
    lesson.meta.quiz.questionsPerRun,
    seed,
    selectionCtx,
  );
  const questions = picked.map((q) => prepareQuestion(q, rng));
  return { lessonId: lesson.meta.id, seed, attemptNumber, questions, results: [] };
}

/**
 * "Can't listen now": every listening question from `fromIndex` on is swapped for an unused
 * non-listening question from the pool, so the run keeps its length. When the pool runs out
 * of those, the remaining listening questions are dropped and the run gets shorter.
 * Mutates the session in place.
 */
export function skipListening(
  session: QuizSession,
  fromIndex: number,
  pool: Question[],
  selectionCtx: SelectionContext,
): void {
  const head = session.questions.slice(0, fromIndex);
  const tail = session.questions.slice(fromIndex);
  const listenCount = tail.filter((q) => q.type === 'listen').length;
  if (listenCount === 0) return;

  const used = new Set(session.questions.map((q) => q.id));
  const rng = mulberry32(hashSeed(`${session.seed}:no-listen:${fromIndex}`));
  const spare = pool.filter((q) => q.type !== 'listen' && !used.has(q.id));
  const weightOf = (q: Question) => weightFor(q, selectionCtx);
  const sampled = weightedSample(spare, weightOf, listenCount, rng);
  // Same word limit as the draw itself: the kept questions and the head already count.
  const keptTail = tail.filter((q) => q.type !== 'listen');
  const sampledIds = new Set(sampled.map((q) => q.id));
  const replacements = capLemmaRepeats(
    sampled,
    spare.filter((q) => !sampledIds.has(q.id)),
    weightOf,
    rng,
    [...head, ...keptTail],
  ).map((q) => prepareQuestion(q, rng));

  const next: Question[] = [];
  for (const q of tail) {
    if (q.type !== 'listen') next.push(q);
    else {
      const replacement = replacements.shift();
      if (replacement) next.push(replacement);
    }
  }
  const spaced = spaceOut(next, head[head.length - 1] ?? null);
  session.questions = [...head, ...spaced];
}

/** The pass threshold for a run shortened by skipped listening, kept in proportion. */
export function scaledPassScore(passScore: number, runLength: number, plannedLength: number): number {
  if (runLength >= plannedLength) return passScore;
  return Math.max(1, Math.ceil((passScore * runLength) / plannedLength));
}

export type { Answer, GradeResult } from './grading';

/**
 * Pushes the FINAL outcome for one question into the session (exactly once per question —
 * a wrong first try that gets retried is never pushed, only the retry's outcome is).
 */
export function recordResult(
  session: QuizSession,
  questionId: string,
  result: GradeResult,
  retried: boolean,
): void {
  session.results.push({
    questionId,
    correct: result.correct,
    almost: result.almost,
    retried,
  });
}

export interface RewardInputs {
  baseXp: number;
  passScore: number;
  totalQuestions: number;
  alreadyPassedBefore: boolean;
  streakDays: number;
  perkXpMultiplier: number;
  perkCoinMultiplier: number;
}

/**
 * The parts one run's reward is made of (SPEC §6.3), so the result screen can show the sum
 * instead of just the answer. `xp` and `coins` are what the formula says *before* the daily
 * limit of paid runs: a run over the limit pays 0 (`RewardResult.capped`) but the screen can
 * still say what it would have been worth.
 */
export interface RewardBreakdown {
  /** The lesson's base XP (`lesson.xp.base`). */
  baseXp: number;
  /** score / total — half-credit answers count 0.5. */
  scoreShare: number;
  /** 0.3 for a lesson passed before, otherwise 1. */
  repeatMultiplier: number;
  /** 1.25 for a flawless run, otherwise 1. */
  perfectMultiplier: number;
  /** The city's xpMultiplier perk total (1 = no bonus). */
  perkXpMultiplier: number;
  /** 1 + 2% per streak day, capped. */
  streakMultiplier: number;
  /** The streak length the bonus was computed from. */
  streakDays: number;
  /** Coins per XP before perks. */
  coinsPerXp: number;
  /** The city's coinMultiplier perk total (1 = no bonus). */
  perkCoinMultiplier: number;
  /** The formula's XP: 0 when the run did not pass. */
  xp: number;
  /** The formula's coins: 0 when the run did not pass. */
  coins: number;
}

export interface RewardResult {
  score: number;
  total: number;
  passed: boolean;
  /** XP actually paid — 0 when the run failed or went over the daily limit of paid runs. */
  xp: number;
  /** Coins actually paid — see `xp`. */
  coins: number;
  perfect: boolean;
  /** The score a pass needed in this run (the lesson's, scaled down when listening was skipped). */
  passScore: number;
  /** The lesson had been passed before this run. */
  alreadyPassedBefore: boolean;
  /** A passing run that paid nothing because the day's paid runs of this lesson were used up. */
  capped: boolean;
  breakdown: RewardBreakdown;
}

/** The score of a finished run: a right answer is 1, a retried or near-miss one 0.5. */
export function scoreOf(results: SessionQuestionResult[]): number {
  let score = 0;
  for (const r of results) {
    if (!r.correct) continue;
    score += r.almost || r.retried ? 0.5 : 1;
  }
  return score;
}

/**
 * The reward formula, in parts: `xp = base × score/total × repeat × perfect × perks × streak`
 * (rounded; 0 when the run did not pass), `coins = xp × coinsPerXp × coin perks` (rounded).
 */
export function computeRewardBreakdown(score: number, inputs: RewardInputs): RewardBreakdown {
  const total = inputs.totalQuestions;
  const passed = score >= inputs.passScore;
  const scoreShare = total > 0 ? score / total : 0;
  const repeatMultiplier = inputs.alreadyPassedBefore ? REWARDS.repeatXpMultiplier : 1.0;
  const perfectMultiplier = score === total ? REWARDS.perfectBonus : 1.0;
  const streakMultiplier =
    1 + Math.min(inputs.streakDays, REWARDS.streakBonusCapDays) * REWARDS.streakBonusPerDay;

  const rawXp = passed
    ? inputs.baseXp *
      scoreShare *
      repeatMultiplier *
      perfectMultiplier *
      inputs.perkXpMultiplier *
      streakMultiplier
    : 0;
  const xp = Math.round(rawXp);
  const coins = Math.round(xp * REWARDS.coinsPerXp * inputs.perkCoinMultiplier);

  return {
    baseXp: inputs.baseXp,
    scoreShare,
    repeatMultiplier,
    perfectMultiplier,
    perkXpMultiplier: inputs.perkXpMultiplier,
    streakMultiplier,
    streakDays: inputs.streakDays,
    coinsPerXp: REWARDS.coinsPerXp,
    perkCoinMultiplier: inputs.perkCoinMultiplier,
    xp,
    coins,
  };
}

/** Scoring & reward formulas per SPEC.md §6.3. */
export function computeRewards(session: QuizSession, inputs: RewardInputs): RewardResult {
  const total = inputs.totalQuestions;
  const score = scoreOf(session.results);
  const passed = score >= inputs.passScore;
  const breakdown = computeRewardBreakdown(score, inputs);
  return {
    score,
    total,
    passed,
    xp: breakdown.xp,
    coins: breakdown.coins,
    perfect: score === total,
    passScore: inputs.passScore,
    alreadyPassedBefore: inputs.alreadyPassedBefore,
    capped: false,
    breakdown,
  };
}
