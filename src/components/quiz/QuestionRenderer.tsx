import { useEffect, useMemo, useState } from 'react';
import type { Choice, LocalizedString, Question, StudyLanguage } from '@/content/schema';
import { resolveLocalized, resolveChoice } from '@/content/schema';
import SwedishText from '@/components/lesson/SwedishText';
import { useLanguage } from '@/store/settings';
import { useT } from '@/i18n';
import { shuffleDisplay } from '@/lib/shuffle';
import { listenSwedish, speakSwedish } from '@/lib/tts';
import type { Answer } from '@/quiz/grading';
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
  speak = false,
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
  /** Pronounce a Swedish choice when it is picked. Off for `listen`, where it would give the answer away. */
  speak?: boolean;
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
          onClick={() => {
            const sv = speak ? swedishChoiceText(choice) : null;
            if (sv) speakSwedish(sv);
            onSelect(i);
          }}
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
          speak
          onSelect={(i) => {
            setMcChoice(i);
            onChange({ kind: 'mc', choiceIndex: i });
          }}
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
          onSelect={(i) => {
            setMcChoice(i);
            onChange({ kind: 'listen', choiceIndex: i });
          }}
        />
      </div>
    );
  }

  if (question.type === 'type-answer' || question.type === 'gap') {
    return (
      <div>
        <p className="mb-4 text-lg font-medium"><PromptText prompt={question.prompt} lang={lang} /></p>
        <input
          type="text"
          value={text}
          disabled={disabled}
          onChange={(e) => {
            setText(e.target.value);
            onChange(
              e.target.value.trim()
                ? { kind: question.type, text: e.target.value }
                : null,
            );
          }}
          placeholder={t('quiz.typeAnswer.placeholder')}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className={
            'w-full rounded-xl border bg-transparent px-4 py-3 text-lg outline-none ' +
            (verdictClasses(verdict, true, false) ?? 'border-granite/25 focus:border-blue-flag dark:border-white/20')
          }
        />
        {'hint' in question && question.hint && (
          <p className="mt-2 text-xs text-granite dark:text-birch/60">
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
              <span lang="sv">{question.tokens[tokenIdx]}</span>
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
                speakSwedish(token);
                const next = [...orderSeq, tokenIdx];
                setOrderSeq(next);
                onChange(next.length === question.tokens.length ? { kind: 'order', order: next } : null);
              }}
              className={
                'sv-word rounded-lg border border-granite/25 px-3 py-1.5 text-sm hover:border-blue-flag/50 dark:border-white/15' +
                (picked ? ' invisible' : '')
              }
            >
              <span lang="sv">{token}</span>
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
    return (
      <div>
        <p className="mb-4 text-lg font-medium">{t('quiz.match.instruction')}</p>
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            {question.pairs.map(([sv], i) => (
              <button
                key={i}
                type="button"
                disabled={disabled || matchedLeft.has(i)}
                onClick={() => {
                  speakSwedish(sv);
                  setActiveLeft(i);
                }}
                className={
                  'sv-word block w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ' +
                  (matchedLeft.has(i)
                    ? 'animate-pop-in border-pine/40 bg-pine/10 opacity-60'
                    : activeLeft === i
                      ? 'border-blue-flag bg-blue-flag/10'
                      : 'border-granite/20 hover:border-blue-flag/40 dark:border-white/15')
                }
              >
                <SwedishText text={sv} />
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {shuffledRight.map((originalIdx) => (
              <button
                key={originalIdx}
                type="button"
                disabled={disabled || matchedRight.has(originalIdx) || activeLeft === null}
                onClick={() => {
                  if (activeLeft === null) return;
                  const next: Array<[number, number]> = [...matchPairs, [activeLeft, originalIdx]];
                  setMatchPairs(next);
                  setActiveLeft(null);
                  onChange(
                    next.length === question.pairs.length ? { kind: 'match', pairs: next } : null,
                  );
                }}
                className={
                  'block w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ' +
                  (matchedRight.has(originalIdx)
                    ? 'animate-pop-in border-pine/40 bg-pine/10 opacity-60'
                    : 'border-granite/20 hover:border-blue-flag/40 dark:border-white/15')
                }
              >
                {question.pairs[originalIdx][1]}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
