import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Choice, LocalizedString, Question, StudyLanguage } from '@/content/schema';
import { resolveLocalized, resolveChoice, resolvePairNative } from '@/content/schema';
import SwedishText from '@/components/lesson/SwedishText';
import { useLanguage } from '@/store/settings';
import { useT } from '@/i18n';
import { shuffleDisplay } from '@/lib/shuffle';
import { listenSwedish, speakSwedish } from '@/lib/tts';
import type { Answer } from '@/quiz/grading';
import { displayTokens, orderTokenTexts } from '@/quiz/orderTokens';
import { addPair, removePair } from '@/quiz/matchState';
import SpecialChars from './SpecialChars';
import { Volume2 } from 'lucide-react';

interface Props {
  question: Question;
  disabled: boolean;
  onChange: (answer: Answer | null) => void;
  /** Bumped by the parent to force a fresh draft when the same question is retried. */
  resetKey: number;
  /** Choice indices crossed out by a spent hint token — mc and listen only. */
  eliminated?: number[];
  /**
   * Set once the answer has been checked: the picked option turns green or red. `reveal`
   * also marks the right option of a wrong answer — off while a retry is still on offer,
   * where showing it would hand the retry its answer.
   */
  verdict?: Verdict | null;
}

export interface Verdict {
  correct: boolean;
  reveal: boolean;
}

// Aurora rather than pine for the border and wash: pine is so dark it reads as grey, not green.
const CORRECT_CLASSES = 'border-aurora bg-aurora/15 text-pine dark:text-aurora';
const WRONG_CLASSES = 'border-lingon bg-lingon/10 text-lingon';
const REVEALED_CLASSES = 'border-dashed border-aurora text-pine dark:text-aurora';

/** Classes for a checked option: green or red if it was picked, a dashed green outline if it is the revealed answer. */
function verdictClasses(verdict: Verdict | null | undefined, picked: boolean, isAnswer: boolean): string | null {
  if (!verdict) return null;
  if (picked) return verdict.correct ? CORRECT_CLASSES : WRONG_CLASSES;
  if (isAnswer && verdict.reveal && !verdict.correct) return REVEALED_CLASSES;
  return null;
}

const optionLetter = ['1', '2', '3', '4', '5', '6'];

/** A plain-string choice is Swedish unless it is written in Cyrillic (translation choices). */
function swedishChoiceText(choice: Choice): string | null {
  return typeof choice === 'string' && !/[Ѐ-ӿ]/.test(choice) ? choice : null;
}

/**
 * A prompt is Swedish only when the question carries nothing but an `sv` text (a gap sentence
 * like "Jag ___ trött."); a generated prompt is written in the interface language around a
 * Swedish word and must not be claimed as Swedish as a whole.
 */
function PromptText({ prompt, lang }: { prompt: LocalizedString; lang: StudyLanguage }) {
  const swedishOnly = prompt.sv !== undefined && prompt.ru === undefined && prompt.en === undefined;
  return <SwedishText text={resolveLocalized(prompt, lang)} lang={swedishOnly ? 'sv' : false} />;
}

function McChoices({
  choices,
  selected,
  onSelect,
  disabled,
  lang,
  eliminated = [],
  answer,
  verdict,
}: {
  choices: Choice[];
  selected: number | null;
  answer: number;
  verdict?: Verdict | null;
  onSelect: (i: number) => void;
  disabled: boolean;
  lang: ReturnType<typeof useLanguage>;
  eliminated?: number[];
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {choices.map((choice, i) => {
        const isOut = eliminated.includes(i);
        const checked = verdictClasses(verdict, selected === i, answer === i);
        return (
        <button
          key={i}
          type="button"
          disabled={disabled || isOut}
          onClick={() => onSelect(i)}
          className={
            'flex items-center gap-2 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ' +
            (checked
              ? checked
              : isOut
              ? 'border-granite/15 text-granite/40 line-through dark:border-white/10 dark:text-birch/25'
              : selected === i
                ? 'border-blue-flag bg-blue-flag/10 dark:bg-blue-flag/20'
                : 'border-granite/20 hover:border-blue-flag/50 hover:bg-granite/5 dark:border-white/15 dark:hover:bg-white/5')
          }
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-granite/10 text-[11px] font-bold dark:bg-white/10">
            {optionLetter[i]}
          </span>
          <SwedishText
            text={resolveChoice(choice, lang)}
            lang={typeof choice === 'string' && swedishChoiceText(choice) !== null ? 'sv' : false}
          />
        </button>
        );
      })}
    </div>
  );
}

export default function QuestionRenderer({
  question,
  disabled,
  onChange,
  resetKey,
  eliminated,
  verdict,
}: Props) {
  const lang = useLanguage();
  const t = useT();
  const [mcChoice, setMcChoice] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [orderSeq, setOrderSeq] = useState<number[]>([]);
  const [tf, setTf] = useState<boolean | null>(null);
  const [matchPairs, setMatchPairs] = useState<Array<[number, number]>>([]);
  const [activeLeft, setActiveLeft] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Where the caret goes after a letter button inserted text (set before the state change).
  const caretRef = useRef<number | null>(null);

  useEffect(() => {
    setMcChoice(null);
    setText('');
    setOrderSeq([]);
    setTf(null);
    setMatchPairs([]);
    setActiveLeft(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, question.id]);

  const shuffledRight = useMemo(() => {
    if (question.type !== 'match') return [];
    return shuffleDisplay(question.pairs.map((_, i) => i));
  }, [question]);

  useEffect(() => {
    if (question.type === 'listen') speakSwedish(question.audioText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (caretRef.current === null || !el) return;
    el.setSelectionRange(caretRef.current, caretRef.current);
    caretRef.current = null;
  }, [text]);

  const pickChoice = (i: number) => {
    if (question.type !== 'mc' && question.type !== 'listen') return;
    // A Swedish choice is pronounced when picked — except in `listen`, where it would give the answer away.
    const sv = question.type === 'mc' ? swedishChoiceText(question.choices[i]) : null;
    if (sv) speakSwedish(sv);
    setMcChoice(i);
    onChange({ kind: question.type, choiceIndex: i });
  };

  // Keyboard: 1..N picks the option with that number — the digits shown on the buttons.
  // Ignored while typing somewhere, and once the answer is checked.
  const choiceCount = question.type === 'mc' || question.type === 'listen' ? question.choices.length : 0;
  useEffect(() => {
    if (disabled || choiceCount === 0) return;
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing || e.defaultPrevented) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      // A dialog (leave the quiz?, an achievement) owns the keyboard while it is open.
      if (document.querySelector('[aria-modal="true"]')) return;
      const n = /^[1-9]$/.test(e.key) ? Number(e.key) : 0;
      if (n < 1 || n > choiceCount || eliminated?.includes(n - 1)) return;
      e.preventDefault();
      pickChoice(n - 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pickChoice only reads the question and setters
  }, [disabled, choiceCount, eliminated, question]);

  const orderPool = useMemo(
    () => (question.type === 'order' ? displayTokens(orderTokenTexts(question.tokens, lang), question.answer) : []),
    [question, lang],
  );

  /** Text typed or inserted: keeps the draft answer in step. */
  const updateText = (value: string) => {
    setText(value);
    if (question.type !== 'type-answer' && question.type !== 'gap') return;
    onChange(value.trim() ? { kind: question.type, text: value } : null);
  };

  /** A letter button: inserts at the caret (or replaces the selection), keeping the input focused. */
  const insertChar = (char: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? start;
    const next = text.slice(0, start) + char + text.slice(end);
    const caret = start + char.length;
    if (next === text) {
      // Nothing changes (the selected letter is replaced by itself), so no render follows to move the caret.
      el?.setSelectionRange(caret, caret);
    } else {
      caretRef.current = caret;
      updateText(next);
    }
    el?.focus({ preventScroll: true });
  };

  if (question.type === 'mc') {
    return (
      <div>
        <p className="mb-4 text-lg font-medium"><PromptText prompt={question.prompt} lang={lang} /></p>
        <McChoices
          choices={question.choices}
          selected={mcChoice}
          disabled={disabled}
          lang={lang}
          eliminated={eliminated}
          answer={question.answer}
          verdict={verdict}
          onSelect={pickChoice}
        />
      </div>
    );
  }

  if (question.type === 'listen') {
    return (
      <div>
        <div className="mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => listenSwedish(question.audioText)}
            className="btn-primary"
          >
            <Volume2 size={16} aria-hidden="true" />
            {t('lesson.play')}
          </button>
          <p className="font-medium"><PromptText prompt={question.prompt} lang={lang} /></p>
        </div>
        <McChoices
          choices={question.choices}
          selected={mcChoice}
          disabled={disabled}
          lang={lang}
          eliminated={eliminated}
          answer={question.answer}
          verdict={verdict}
          onSelect={pickChoice}
        />
      </div>
    );
  }

  if (question.type === 'type-answer' || question.type === 'gap') {
    return (
      <div>
        <p className="mb-4 text-lg font-medium"><PromptText prompt={question.prompt} lang={lang} /></p>
        <input
          ref={inputRef}
          type="text"
          value={text}
          disabled={disabled}
          onChange={(e) => updateText(e.target.value)}
          placeholder={t('quiz.typeAnswer.placeholder')}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className={
            'w-full rounded-xl border bg-transparent px-4 py-3 text-lg outline-none ' +
            (verdictClasses(verdict, true, false) ?? 'border-granite/25 focus:border-blue-flag dark:border-white/20')
          }
        />
        <SpecialChars onInsert={insertChar} disabled={disabled} />
        {'hint' in question && question.hint && (
          <p className="mt-3 text-sm leading-snug text-granite dark:text-birch/85">
            {resolveLocalized(question.hint, lang)}
          </p>
        )}
      </div>
    );
  }

  if (question.type === 'true-false') {
    return (
      <div>
        <p className="mb-4 text-lg font-medium"><PromptText prompt={question.prompt} lang={lang} /></p>
        <div className="flex gap-3">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              disabled={disabled}
              onClick={() => {
                setTf(v);
                onChange({ kind: 'true-false', value: v });
              }}
              className={
                'flex-1 rounded-xl border px-4 py-3 font-semibold transition-colors ' +
                (verdictClasses(verdict, tf === v, question.answer === v) ??
                (tf === v
                  ? 'border-blue-flag bg-blue-flag/10'
                  : 'border-granite/20 hover:border-blue-flag/50 dark:border-white/15'))
              }
            >
              {v ? t('quiz.trueFalse.true') : t('quiz.trueFalse.false')}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (question.type === 'order') {
    return (
      <div>
        <p className="mb-4 text-lg font-medium"><PromptText prompt={question.prompt} lang={lang} /></p>
        <div
          className={
            'mb-3 flex min-h-12 flex-wrap gap-2 rounded-xl border p-3 ' +
            (verdictClasses(verdict, true, false) ?? 'border-dashed border-granite/30 dark:border-white/20')
          }
        >
          {orderSeq.length === 0 && (
            <span className="text-sm text-granite/60">…</span>
          )}
          {orderSeq.map((tokenIdx, pos) => (
            <button
              key={pos}
              type="button"
              disabled={disabled}
              onClick={() => {
                const next = orderSeq.filter((_, i) => i !== pos);
                setOrderSeq(next);
                onChange(next.length === question.tokens.length ? { kind: 'order', order: next } : null);
              }}
              className="sv-word animate-pop-in rounded-lg bg-blue-flag/10 px-3 py-1.5 text-sm dark:bg-blue-flag/25"
            >
              <span lang={typeof question.tokens[tokenIdx] === 'string' ? 'sv' : undefined}>{orderPool[tokenIdx]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Every token keeps its slot in the pool: a picked one leaves an invisible
              placeholder of the same size, so the rest never shift under the next tap. */}
          {question.tokens.map((token, tokenIdx) => {
            const picked = orderSeq.includes(tokenIdx);
            return (
            <button
              key={tokenIdx}
              type="button"
              disabled={disabled || picked}
              aria-hidden={picked || undefined}
              tabIndex={picked ? -1 : undefined}
              onClick={() => {
                if (typeof token === 'string') speakSwedish(token);
                const next = [...orderSeq, tokenIdx];
                setOrderSeq(next);
                onChange(next.length === question.tokens.length ? { kind: 'order', order: next } : null);
              }}
              className={
                'sv-word rounded-lg border border-granite/25 px-3 py-1.5 text-sm hover:border-blue-flag/50 dark:border-white/15' +
                (picked ? ' invisible' : '')
              }
            >
              <span lang={typeof question.tokens[tokenIdx] === 'string' ? 'sv' : undefined}>{orderPool[tokenIdx]}</span>
            </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (question.type === 'match') {
    const matchedLeft = new Set(matchPairs.map(([l]) => l));
    const matchedRight = new Set(matchPairs.map(([, r]) => r));
    // The number a paired button carries: the order the learner paired them in, shown on both sides.
    const pairNumber = (side: 0 | 1, i: number) => matchPairs.findIndex((pair) => pair[side] === i) + 1;
    const commit = (next: Array<[number, number]>) => {
      setMatchPairs(next);
      setActiveLeft(null);
      // Only a full set of pairs is an answer; undoing one makes it incomplete again.
      onChange(next.length === question.pairs.length ? { kind: 'match', pairs: next } : null);
    };
    const badge = (n: number) => (
      <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-pine/20 text-[11px] font-bold">
        {n}
      </span>
    );
    return (
      <div>
        <p className="mb-1 text-lg font-medium">{t('quiz.match.instruction')}</p>
        <p className="mb-4 min-h-5 text-sm text-granite dark:text-birch/80">
          {matchPairs.length > 0 && !disabled ? t('quiz.match.undo') : ''}
        </p>
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            {question.pairs.map(([sv], i) => (
              <button
                key={i}
                type="button"
                disabled={disabled}
                title={matchedLeft.has(i) ? t('quiz.match.undo') : undefined}
                onClick={() => {
                  // Tapping a paired word takes the pair apart again.
                  if (matchedLeft.has(i)) {
                    commit(removePair(matchPairs, 'left', i));
                    return;
                  }
                  if (typeof sv === 'string') speakSwedish(sv);
                  setActiveLeft(activeLeft === i ? null : i);
                }}
                className={
                  'sv-word block min-h-11 w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ' +
                  (matchedLeft.has(i)
                    ? 'animate-pop-in border-pine/40 bg-pine/10'
                    : activeLeft === i
                      ? 'border-blue-flag bg-blue-flag/10'
                      : 'border-granite/20 hover:border-blue-flag/40 dark:border-white/15')
                }
              >
                {matchedLeft.has(i) && badge(pairNumber(0, i))}
                <SwedishText text={resolvePairNative(sv, lang)} lang={typeof sv === 'string' ? 'sv' : false} />
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {shuffledRight.map((originalIdx) => (
              <button
                key={originalIdx}
                type="button"
                disabled={disabled || (!matchedRight.has(originalIdx) && activeLeft === null)}
                title={matchedRight.has(originalIdx) ? t('quiz.match.undo') : undefined}
                onClick={() => {
                  if (matchedRight.has(originalIdx)) {
                    commit(removePair(matchPairs, 'right', originalIdx));
                    return;
                  }
                  if (activeLeft === null) return;
                  commit(addPair(matchPairs, activeLeft, originalIdx));
                }}
                className={
                  'block min-h-11 w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ' +
                  (matchedRight.has(originalIdx)
                    ? 'animate-pop-in border-pine/40 bg-pine/10'
                    : 'border-granite/20 hover:border-blue-flag/40 dark:border-white/15')
                }
              >
                {matchedRight.has(originalIdx) && badge(pairNumber(1, originalIdx))}
                {resolvePairNative(question.pairs[originalIdx][1], lang)}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
