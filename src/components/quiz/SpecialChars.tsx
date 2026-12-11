import { useState } from 'react';
import { ArrowBigUp } from 'lucide-react';
import { useT } from '@/i18n';

const LETTERS = ['å', 'ä', 'ö'];

/**
 * A row of å ä ö under a typing input, for keyboards that make them awkward, with a shift key
 * for the capitals (it releases after one letter, like a phone keyboard). The buttons keep the
 * input focused — `onMouseDown` is cancelled — so the on-screen keyboard stays open on mobile.
 */
export default function SpecialChars({
  onInsert,
  disabled = false,
}: {
  onInsert: (char: string) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const [upper, setUpper] = useState(false);
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();
  const base =
    'flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-lg font-semibold transition-colors disabled:opacity-40';

  return (
    <div className="mt-3 flex items-center gap-2" role="group" aria-label={t('quiz.chars.label')}>
      {LETTERS.map((letter) => {
        const char = upper ? letter.toUpperCase() : letter;
        return (
          <button
            key={letter}
            type="button"
            disabled={disabled}
            onMouseDown={keepFocus}
            onClick={() => {
              onInsert(char);
              setUpper(false);
            }}
            aria-label={t('quiz.chars.insert', { char })}
            className={`${base} border-granite/25 hover:border-blue-flag/50 hover:bg-granite/5 dark:border-white/20 dark:hover:bg-white/5`}
          >
            <span lang="sv">{char}</span>
          </button>
        );
      })}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={keepFocus}
        onClick={() => setUpper((v) => !v)}
        aria-pressed={upper}
        aria-label={t('quiz.chars.shift')}
        title={t('quiz.chars.shift')}
        className={`${base} ${
          upper
            ? 'border-blue-flag bg-blue-flag/10 dark:bg-blue-flag/20'
            : 'border-granite/25 hover:border-blue-flag/50 dark:border-white/20'
        }`}
      >
        <ArrowBigUp size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
