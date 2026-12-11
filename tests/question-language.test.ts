import { afterEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import {
  matchQuestionSchema,
  gapQuestionSchema,
  mcQuestionSchema,
  orderQuestionSchema,
  pairNativeKey,
  resolvePairNative,
  type Question,
} from '@/content/schema';
import { questionLanguageProblems } from '@/content/questionLanguage';
import { grade } from '@/quiz/grading';
import { buildHint } from '@/quiz/hints';
import { loadQuizRun, QUIZ_RUN_KEY } from '@/quiz/runStorage';
import QuestionRenderer from '@/components/quiz/QuestionRenderer';
import { useAppStore } from '@/store/appStore';

const base = { id: 'match-1', difficulty: 1, tags: [], generated: false, prompt: { ru: 'x', en: 'x' } };

const newShape = matchQuestionSchema.parse({
  ...base,
  type: 'match',
  pairs: [
    ['bil', { ru: 'машина', en: 'car' }],
    ['hus', { ru: 'дом', en: 'house' }],
  ],
});
// A run saved before the change, or a lesson that is not migrated yet: right side is a plain Russian string.
const oldShape = matchQuestionSchema.parse({
  ...base,
  type: 'match',
  pairs: [
    ['bil', 'машина'],
    ['hus', 'дом'],
  ],
});

afterEach(() => {
  cleanup();
  useAppStore.setState({ language: 'en' });
});

describe('match pairs: shapes', () => {
  it('parse both [sv, {ru, en}] and the old [sv, ru] tuple', () => {
    expect(newShape.pairs[0][1]).toEqual({ ru: 'машина', en: 'car' });
    expect(oldShape.pairs[0][1]).toBe('машина');
  });
  it('picks the study language, falling back to ru when en is missing', () => {
    expect(resolvePairNative({ ru: 'машина', en: 'car' }, 'en')).toBe('car');
    expect(resolvePairNative({ ru: 'машина', en: 'car' }, 'ru')).toBe('машина');
    expect(resolvePairNative({ ru: 'машина' }, 'en')).toBe('машина');
    expect(resolvePairNative('машина', 'en')).toBe('машина');
  });
  it('compares by the Russian text in either interface language', () => {
    expect(pairNativeKey({ ru: 'машина', en: 'car' })).toBe('машина');
    expect(pairNativeKey('машина')).toBe('машина');
  });
  it('grades both shapes the same', () => {
    for (const q of [newShape, oldShape] as Question[]) {
      expect(grade(q, { kind: 'match', pairs: [[0, 0], [1, 1]] }).correct).toBe(true);
      expect(grade(q, { kind: 'match', pairs: [[0, 1], [1, 0]] }).correct).toBe(false);
    }
  });
  it('builds the one-pair hint in the study language', () => {
    expect(buildHint(newShape as Question, 'en')?.messageValue).toBe('bil = car');
    expect(buildHint(newShape as Question, 'ru')?.messageValue).toBe('bil = машина');
  });
});

describe('QuestionRenderer', () => {
  const show = (q: Question, language: 'en' | 'ru') => {
    useAppStore.setState({ language });
    return render(createElement(QuestionRenderer, { question: q, disabled: false, onChange: () => {}, resetKey: 0 }));
  };
  it('shows the English right-hand column in English', () => {
    show(newShape as Question, 'en');
    expect(screen.getByText('car')).toBeInTheDocument();
    expect(screen.queryByText('машина')).toBeNull();
  });
  it('shows the Russian right-hand column in Russian', () => {
    show(newShape as Question, 'ru');
    expect(screen.getByText('машина')).toBeInTheDocument();
    expect(screen.queryByText('car')).toBeNull();
  });
  it('renders an old-shaped pair without crashing', () => {
    show(oldShape as Question, 'en');
    expect(screen.getByText('машина')).toBeInTheDocument();
  });
  it('shows a gap hint in the interface language, with pure Swedish in the sentence', () => {
    const gap = gapQuestionSchema.parse({
      id: 'gap-1',
      type: 'gap',
      prompt: { sv: 'Staden ___ jag bor är liten.' },
      answer: ['där'],
      hint: { ru: 'где', en: 'where' },
    });
    show(gap as Question, 'en');
    expect(screen.getByText('Staden ___ jag bor är liten.')).toBeInTheDocument();
    expect(screen.getByText('where')).toBeInTheDocument();
    cleanup();
    show(gap as Question, 'ru');
    expect(screen.getByText('где')).toBeInTheDocument();
  });
  it('shows a localized mc option and a localized order token in the interface language', () => {
    const mc = mcQuestionSchema.parse({
      id: 'mc-1',
      type: 'mc',
      prompt: { ru: 'q', en: 'q' },
      choices: ['hej', { ru: 'привет', en: 'hello' }],
      answer: 1,
    });
    show(mc as Question, 'en');
    expect(screen.getByText('hello')).toBeInTheDocument();
    cleanup();
    const order = orderQuestionSchema.parse({
      id: 'order-1',
      type: 'order',
      prompt: { ru: 'q', en: 'q' },
      tokens: [{ ru: 'Тезис', en: 'Thesis' }, { ru: 'Вывод', en: 'Conclusion' }],
      answer: [0, 1],
    });
    show(order as Question, 'en');
    expect(screen.getByText('Thesis')).toBeInTheDocument();
    expect(grade(order as Question, { kind: 'order', order: [0, 1] }).correct).toBe(true);
  });
});

describe('a run saved before the change', () => {
  it('loads with old-shaped pairs and renders them', () => {
    const snapshot = {
      v: 1,
      lessonId: 'sfi-a/x',
      savedAt: Date.now(),
      seed: 's',
      attemptNumber: 1,
      index: 0,
      results: [],
      retriesLeft: 1,
      hintsLeft: 1,
      questions: [oldShape],
    };
    sessionStorage.setItem(QUIZ_RUN_KEY, JSON.stringify(snapshot));
    const loaded = loadQuizRun('sfi-a/x');
    expect(loaded).not.toBeNull();
    show(loaded!.questions[0] as Question);
    function show(q: Question) {
      useAppStore.setState({ language: 'en' });
      render(createElement(QuestionRenderer, { question: q, disabled: false, onChange: () => {}, resetKey: 0 }));
    }
    expect(screen.getByText('машина')).toBeInTheDocument();
    sessionStorage.removeItem(QUIZ_RUN_KEY);
  });
});

describe('questionLanguageProblems', () => {
  const gap = (over: object) =>
    gapQuestionSchema.parse({ id: 'gap-1', type: 'gap', prompt: { sv: 'Jag ___.' }, answer: ['x'], ...over }) as Question;

  it('passes a clean question', () => {
    expect(questionLanguageProblems(gap({ hint: { ru: 'где', en: 'where' } }))).toEqual([]);
    expect(questionLanguageProblems(newShape as Question)).toEqual([]);
  });
  it('fails Cyrillic inside a Swedish-only field', () => {
    expect(questionLanguageProblems(gap({ prompt: { sv: 'Jag ___. (где)' } })).join()).toMatch(/Cyrillic in prompt\.sv/);
    const pairs = matchQuestionSchema.parse({
      ...base,
      type: 'match',
      pairs: [
        ['Привет', { ru: 'a', en: 'a' }],
        ['hus', { ru: 'b', en: 'b' }],
      ],
    });
    expect(questionLanguageProblems(pairs as Question).join()).toMatch(/left side/);
    const mc = mcQuestionSchema.parse({
      id: 'mc-1',
      type: 'mc',
      prompt: { ru: 'q', en: 'q' },
      choices: ['hej', 'привет'],
      answer: 0,
    });
    expect(questionLanguageProblems(mc as Question).join()).toMatch(/Cyrillic inside a plain/);
  });
  it('fails a missing en on hints, pairs and options', () => {
    expect(questionLanguageProblems(gap({ hint: { ru: 'где' } })).join()).toMatch(/no English/);
    expect(questionLanguageProblems(oldShape as Question).join()).toMatch(/plain string/);
    const partial = matchQuestionSchema.parse({
      ...base,
      type: 'match',
      pairs: [
        ['bil', { ru: 'машина' }],
        ['hus', { ru: 'дом', en: 'house' }],
      ],
    });
    expect(questionLanguageProblems(partial as Question).join()).toMatch(/no English/);
  });
  it('fails one Russian right side with different English texts', () => {
    const same = matchQuestionSchema.parse({
      ...base,
      type: 'match',
      pairs: [
        ['en', { ru: 'один', en: 'a' }],
        ['ett', { ru: 'один', en: 'one' }],
      ],
    });
    expect(questionLanguageProblems(same as Question).join()).toMatch(/different English texts/);
  });
});
