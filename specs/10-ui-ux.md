# 10. UI/UX requirements

> Part of the product spec — the table of contents is [SPEC.md](../SPEC.md).
> A Russian version lives in [10-ui-ux_ru.md](10-ui-ux_ru.md) and must be kept in sync.

- **Mobile-first.** Most study happens on a phone. Quiz answer targets ≥ 44 px, and so is every
  other control a thumb has to hit: text links, "Back", the logo, the language switch, a settings
  row (the whole row is the label) and a listen button, whose circle stays small but gets an
  invisible 44 px hit area. The shared `.tap-link` class gives a link that size.
- **Navigation.** The header row (from 1024 px) and the mobile bar below it carry the same six
  items: Home, Topics, Review, Stockholm, Stats, Settings. Review shows a badge with the number
  of words due, hidden at 0. The reference is not a seventh item — it does not fit a 390 px bar
  next to Russian labels — and is linked from Home and Topics.
- **Dark mode** via Tailwind `class` strategy, defaulting to system preference.
- **Language toggle in the header.** A single `RU / EN` switch sits in the top bar on every page.
  It controls **both** the interface language and the translation shown next to Swedish — there is
  one language setting, not two. Default: `en`. Persisted as `language` in the
  save (localStorage key `swedish-app`, §7) and read from it before first paint, so there is no
  flash of the wrong language.
  All UI strings go through `i18n`; no hardcoded text in components. Swedish is content only —
  there is no Swedish interface locale in v1.
  A count in a string never hard-codes its noun: `{count|word|words}` picks the plural form
  through `Intl.PluralRules` — two forms in English, one / few / many in Russian ("1 день",
  "3 дня", "5 дней") — so `en.json` and `ru.json` keep identical keys and placeholders
  (`tests/i18n.test.ts`). The currency reads `kr` in English and `крона / кроны / крон` in Russian.
  Numbers follow the interface language too: `1,000` in English, `1 000` in Russian (`formatNumber`).
- **Language in the markup.** `<html lang>` follows the interface language, and Swedish text —
  words, examples, dialogue lines, typed answers — is wrapped in `lang="sv"` (`SwedishText`),
  so a screen reader switches voice. A quiz prompt written in the interface language around a
  Swedish word is not marked; one that is only Swedish (a gap sentence) is.
- **Typing aids.** A quiz question that asks for typed text shows an on-screen å ä ö row (with a
  shift key for capitals) under the input, 44 px keys that insert at the caret without taking focus
  from the input. Hints and examples under the input are 14 px at body-text contrast. The quiz
  header carries a sound toggle beside Quit and a labelled "Second chance" badge (SPEC §6.2).
- **Page titles.** Every routed page sets `document.title` to "Page · Swedish"
  (`useDocumentTitle`), and the home page to "Swedish".
- **Not found.** An unknown lesson, course, summary or dialogue id renders a not-found state in
  place — a heading, a sentence saying what is missing and a link to the list it belongs to
  (topics, summaries, dialogues) — rather than a blank body. Any other unknown address redirects
  to `/404`, whose page has the same heading and a link home.
- **Level labelling honesty:** every track carries a `note` rendered above its levels, saying that
  the topic breakdown inside the courses is a pragmatic approximation, not the official
  Skolverket syllabus.
- **Audio everywhere:** every Swedish word, example and question prompt has a speaker button.
  On first load, warn once if no `sv-SE` voice is installed, with a link to OS instructions.
- **The result screen explains itself.** A failed run gets a neutral icon, the pass mark ("Need 7/10
  to pass"), "Try again" as the primary button and, for a lesson already passed, "Practice run —
  your best is 8/10". Every zero or reduced reward says why (failed, repeat ×0.3, daily limit of paid
  passes), a fractional score has a one-line note (a retry or near-miss counts as half), and a
  collapsible "How was this calculated?" lists the reward factor by factor. All achievements of the
  run sit in one list with their count and coins up front, and nothing is toasted over the screen.
  The same list closes a review.
- **Stats** shows words learned (answered correctly twice in a row, defined in a caption) beside
  words seen, topics passed, accuracy, total XP, coins earned, current and best streak, and when the
  next review is due. **Review** with nothing due says "All caught up. Next review in 5 h" (the
  same words as Home); only an empty deck says to finish a lesson first.
- **A disabled control says why.** A greyed-out Build / Upgrade states what is missing ("Need 32
  more 🪙") in text, a locked era shows "3,900 XP to go (4,100 / 8,000)" with a progress bar, and a
  locked era's building previews are dashed and badged "Locked" instead of dimmed.
- **Positive feedback:** an aurora sweep on a perfect run, a coin-count animation, subtle sounds
  (mutable), encouraging copy in Swedish. Full motion, sound and voice spec in §11.6–11.8.
- **Accessibility:** full keyboard navigation, visible focus rings, `aria-live` for feedback,
  respect `prefers-reduced-motion`, contrast ≥ 4.5:1.
- **PWA:** installable, offline-capable via a service worker precaching the app shell and
  all content JSON. A new version installs in the background and waits; it takes over, with a
  reload, only once the learner is off the quiz, review or result screen, and the app checks for
  one on every return to the foreground (`src/lib/appUpdate.ts`). Manifest `id` `/swedish/`, so
  the app installs next to the other apps on `gray0072.github.io`.
