import { describe, expect, it } from 'vitest';
import {
  MAX_QUESTIONS_PER_LEMMA,
  capLemmaRepeats,
  lemmasOf,
  sameSubject,
  selectQuestions,
  spaceOut,
  weightFor,
  type SelectionContext,
} from '@/quiz/selection';
import { createSession, skipListening } from '@/quiz/engine';
import type { LessonContent } from '@/content/loader';
import type { Question } from '@/content/schema';

function makeQuestion(id: string, difficulty: 1 | 2 | 3 = 1): Question {
  return {
    id,
    type: 'true-false',
    difficulty,
    tags: [],
    generated: false,
    prompt: { ru: id },
    answer: true,
  };
}

describe('weightFor', () => {
  const ctx: SelectionContext = { previousRunIds: [], itemStats: {} };

  it('weights an unseen item highest', () => {
    const unseen = weightFor(makeQuestion('a'), ctx);
    const mastered = weightFor(makeQuestion('b'), {
      ...ctx,
      itemStats: { b: { seen: 5, correct: 4, lastCorrect: true } },
    });
    expect(unseen).toBeGreaterThan(mastered);
  });

  it('weights a recently-wrong item above a mastered one', () => {
    const wrong = weightFor(makeQuestion('a'), {
      ...ctx,
      itemStats: { a: { seen: 2, correct: 0, lastCorrect: false } },
    });
    const mastered = weightFor(makeQuestion('b'), {
      ...ctx,
      itemStats: { b: { seen: 5, correct: 4, lastCorrect: true } },
    });
    expect(wrong).toBeGreaterThan(mastered);
  });
});

describe('selectQuestions', () => {
  const pool = Array.from({ length: 20 }, (_, i) => makeQuestion(`q${i}`));
  const emptyCtx: SelectionContext = { previousRunIds: [], itemStats: {} };

  it('is deterministic for the same seed', () => {
    const a = selectQuestions(pool, 10, 'seed-1', emptyCtx);
    const b = selectQuestions(pool, 10, 'seed-1', emptyCtx);
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
  });

  it('never repeats a question within one run', () => {
    const picked = selectQuestions(pool, 10, 'seed-2', emptyCtx);
    expect(new Set(picked.map((q) => q.id)).size).toBe(10);
  });

  it('excludes the previous run when enough alternatives exist', () => {
    const previousRunIds = pool.slice(0, 10).map((q) => q.id);
    const picked = selectQuestions(pool, 10, 'seed-3', { ...emptyCtx, previousRunIds });
    const overlap = picked.filter((q) => previousRunIds.includes(q.id));
    expect(overlap.length).toBe(0);
  });

  it('falls back to the full pool when exclusion would leave too few items', () => {
    const smallPool = pool.slice(0, 5);
    const previousRunIds = smallPool.map((q) => q.id);
    const picked = selectQuestions(smallPool, 5, 'seed-4', { ...emptyCtx, previousRunIds });
    expect(picked.length).toBe(5);
  });
});

function about(id: string, lemma: string, over: Partial<Question> = {}): Question {
  return { ...makeQuestion(id), lemma, ...over } as Question;
}

function mcOf(id: string, lemma: string, choices: string[]): Question {
  return {
    id,
    type: 'mc',
    difficulty: 1,
    tags: [],
    generated: true,
    lemma,
    prompt: { ru: id },
    choices,
    answer: 0,
  };
}

function listenOf(id: string, audioText: string): Question {
  return {
    id,
    type: 'listen',
    difficulty: 1,
    tags: [],
    generated: false,
    audioText,
    prompt: { ru: id },
    choices: [audioText, 'a', 'b', 'c'],
    answer: 0,
  };
}

describe('lemmasOf / sameSubject', () => {
  it('reads the lemma of a generated question, the audio of a listening one, a Swedish right answer of an mc', () => {
    expect(lemmasOf(about('a', 'Granne'))).toEqual(['granne']);
    expect(lemmasOf(listenOf('l', 'granne'))).toContain('granne');
    expect(lemmasOf({ ...mcOf('m', 'x', ['öra', 'a', 'b']), lemma: undefined } as Question)).toEqual(['öra']);
  });

  it('does not take a function word or a translation for a topic', () => {
    expect(lemmasOf({ ...mcOf('m', 'x', ['en', 'ett']), lemma: undefined } as Question)).toEqual([]);
    const translated = { ...mcOf('m', 'x', ['a']), lemma: undefined, choices: [{ ru: 'ухо', en: 'ear' }, 'b'] } as Question;
    expect(lemmasOf(translated)).toEqual([]);
  });

  it('treats a question about the same word, or with the same wrong options, as the same subject', () => {
    expect(sameSubject(about('a', 'öra'), about('b', 'öra'))).toBe(true);
    expect(sameSubject(about('a', 'öra'), about('b', 'ögon'))).toBe(false);
    expect(sameSubject(mcOf('a', 'x', ['x', 'p', 'q', 'r']), mcOf('b', 'y', ['y', 'r', 'q', 'p']))).toBe(true);
    expect(sameSubject(mcOf('a', 'x', ['x', 'p', 'q', 'r']), mcOf('b', 'y', ['y', 'p', 'q', 's']))).toBe(false);
  });
});

describe('spaceOut', () => {
  it('moves a question about the same word away from its neighbour', () => {
    const run = [about('1', 'öra'), about('2', 'öra'), about('3', 'näsa'), about('4', 'mun')];
    const spaced = spaceOut(run);
    expect(spaced.map((q) => q.id).sort()).toEqual(['1', '2', '3', '4']);
    for (let i = 1; i < spaced.length; i++) expect(sameSubject(spaced[i - 1], spaced[i])).toBe(false);
  });

  it('keeps the order when nothing conflicts and loses nothing when it cannot be fixed', () => {
    const fine = [about('1', 'a'), about('2', 'b'), about('3', 'c')];
    expect(spaceOut(fine).map((q) => q.id)).toEqual(['1', '2', '3']);
    const stuck = [about('1', 'a'), about('2', 'a')];
    expect(spaceOut(stuck)).toHaveLength(2);
  });

  it('counts the question before the run', () => {
    const spaced = spaceOut([about('1', 'öra'), about('2', 'mun')], about('0', 'öra'));
    expect(spaced.map((q) => q.id)).toEqual(['2', '1']);
  });
});

describe('capLemmaRepeats', () => {
  const rng = () => 0.5;
  it('swaps the third question about a word for another one, keeping the length', () => {
    const picked = [about('1', 'granne'), about('2', 'granne'), about('3', 'granne'), about('4', 'bil')];
    const spare = [about('5', 'hus'), about('6', 'katt')];
    const out = capLemmaRepeats(picked, spare, () => 1, rng);
    expect(out).toHaveLength(4);
    expect(out.filter((q) => q.lemma === 'granne')).toHaveLength(MAX_QUESTIONS_PER_LEMMA);
    expect(out.map((q) => q.id)).toContain('4');
  });

  it('keeps the original when nothing else is left rather than shortening the run', () => {
    const picked = [about('1', 'a'), about('2', 'a'), about('3', 'a')];
    expect(capLemmaRepeats(picked, [], () => 1, rng)).toHaveLength(3);
  });

  it('counts questions already in the run', () => {
    const out = capLemmaRepeats([about('3', 'a')], [about('4', 'b')], () => 1, rng, [about('1', 'a'), about('2', 'a')]);
    expect(out.map((q) => q.id)).toEqual(['4']);
  });
});

describe('selectQuestions — one word does not take over a run', () => {
  const ctx: SelectionContext = { previousRunIds: [], itemStats: {} };
  // Eight words, five questions each (the shape of a generated pool: sv→native, native→sv, listen, type, …).
  const pool = Array.from({ length: 8 }, (_, w) =>
    Array.from({ length: 5 }, (_, k) => about(`w${w}-${k}`, `word${w}`)),
  ).flat();

  it('never asks about one word more than twice, nor twice in a row', () => {
    for (let n = 0; n < 40; n++) {
      const run = selectQuestions(pool, 10, `spacing-${n}`, ctx);
      expect(run).toHaveLength(10);
      expect(new Set(run.map((q) => q.id)).size).toBe(10);
      const counts = new Map<string, number>();
      run.forEach((q) => counts.set(q.lemma!, (counts.get(q.lemma!) ?? 0) + 1));
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(MAX_QUESTIONS_PER_LEMMA);
      for (let i = 1; i < run.length; i++) expect(run[i].lemma, `${n}:${i}`).not.toBe(run[i - 1].lemma);
    }
  });

  it('is still deterministic for a seed', () => {
    const a = selectQuestions(pool, 10, 'same', ctx).map((q) => q.id);
    expect(selectQuestions(pool, 10, 'same', ctx).map((q) => q.id)).toEqual(a);
  });

  it('keeps the SRS weighting: a word the learner got wrong still dominates the draw', () => {
    const wrongCtx: SelectionContext = {
      previousRunIds: [],
      itemStats: Object.fromEntries(
        pool.filter((q) => q.lemma === 'word0').map((q) => [q.id, { seen: 3, correct: 0, lastCorrect: false }]),
      ),
    };
    const seenStats: SelectionContext = {
      previousRunIds: [],
      itemStats: Object.fromEntries(pool.map((q) => [q.id, { seen: 4, correct: 4, lastCorrect: true }])),
    };
    let weak = 0;
    let neutral = 0;
    for (let n = 0; n < 60; n++) {
      weak += selectQuestions(pool, 10, `w-${n}`, { ...wrongCtx, itemStats: { ...seenStats.itemStats, ...wrongCtx.itemStats } })
        .filter((q) => q.lemma === 'word0').length;
      neutral += selectQuestions(pool, 10, `w-${n}`, seenStats).filter((q) => q.lemma === 'word0').length;
    }
    expect(weak).toBeGreaterThan(neutral);
  });
});

describe('skipListening keeps the word limit', () => {
  it('replaces listening questions without a third question about a word', () => {
    const pool = [
      about('a1', 'bil'),
      about('a2', 'bil'),
      listenOf('l1', 'granne'),
      ...Array.from({ length: 6 }, (_, k) => about(`b${k}`, 'bil')),
      ...Array.from({ length: 6 }, (_, k) => about(`c${k}`, `ord${k}`)),
    ];
    const lesson = { meta: { id: 'x/y', quiz: { questionsPerRun: 3, passScore: 2 } }, pool } as unknown as LessonContent;
    const ctx: SelectionContext = { previousRunIds: [], itemStats: {} };
    const session = createSession(lesson, 1, ctx);
    session.questions = [pool[0], pool[1], pool[2]];
    skipListening(session, 2, pool, ctx);
    expect(session.questions).toHaveLength(3);
    expect(session.questions.some((q) => q.type === 'listen')).toBe(false);
    expect(session.questions.filter((q) => q.lemma === 'bil')).toHaveLength(2);
  });
});
