import { Volume2 } from 'lucide-react';
import { useT } from '@/i18n';
import { listenSwedish, speakableSwedish } from '@/lib/tts';

/**
 * The listen button. The circle stays small so it fits beside a word, while an invisible
 * ring around it (the `after:` box) makes the touch target 44px, the minimum a thumb hits
 * reliably. The label is in the interface language; only the word inside it is Swedish.
 */
export default function AudioButton({ text, rate }: { text: string; rate?: number }) {
  const t = useT();
  const label = t('audio.listen', { text: speakableSwedish(text) });
  return (
    <button
      type="button"
      onClick={() => listenSwedish(text, rate)}
      aria-label={label}
      title={label}
      className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-granite after:absolute after:-inset-2 after:content-[''] hover:bg-granite/10 hover:text-falu dark:text-birch/60 dark:hover:bg-white/10 dark:hover:text-gold"
    >
      <Volume2 size={15} aria-hidden="true" />
    </button>
  );
}
