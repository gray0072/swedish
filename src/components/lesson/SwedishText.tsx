import { Fragment } from 'react';

/**
 * Swedish text with its `[notes]` set apart (see src/content/swedishText.ts): a note is not
 * part of the Swedish, so it reads as a small muted annotation — "anden accent 1" — rather
 * than as literal brackets inside the word.
 *
 * The text is wrapped in `lang="sv"`, so a screen reader switches to a Swedish voice and the
 * browser hyphenates and spell-checks it as Swedish while the page itself is English or
 * Russian. Pass `lang={false}` for text that is only partly Swedish (a quiz prompt written in
 * the interface language) and must not be claimed as Swedish.
 */
export default function SwedishText({ text, lang = 'sv' }: { text: string; lang?: string | false }) {
  const parts = text.split(/(\[[^\]]*\])/);
  const content =
    parts.length === 1 ? (
      text
    ) : (
      <>
        {parts.map((part, i) =>
          part.startsWith('[') && part.endsWith(']') ? (
            <span
              key={i}
              className="mx-0.5 rounded bg-granite/10 px-1 py-px align-middle text-[0.75em] font-normal not-italic text-granite dark:bg-white/10 dark:text-birch/60"
            >
              {part.slice(1, -1)}
            </span>
          ) : (
            <Fragment key={i}>{part}</Fragment>
          ),
        )}
      </>
    );
  return lang ? <span lang={lang}>{content}</span> : <>{content}</>;
}
