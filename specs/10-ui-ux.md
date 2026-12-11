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
  one language setting, not two. Default: `en`. Persisted to localStorage under
  `swedish-app:language` (written eagerly on change, also mirrored into the save file) and read
  before first paint so there is no flash of the wrong language.
  All UI strings go through `i18n`; no hardcoded text in components. Swedish is content only —
  there is no Swedish interface locale in v1.
  A count in a string never hard-codes its noun: `{count|word|words}` picks the plural form
  through `Intl.PluralRules` — two forms in English, one / few / many in Russian ("1 день",
  "3 дня", "5 дней") — so `en.json` and `ru.json` keep identical keys and placeholders
  (`tests/i18n.test.ts`). The currency reads `kr` in English and `крона / кроны / крон` in Russian.
- **Language in the markup.** `<html lang>` follows the interface language, and Swedish text —
  words, examples, dialogue lines, typed answers — is wrapped in `lang="sv"` (`SwedishText`),
  so a screen reader switches voice. A quiz prompt written in the interface language around a
  Swedish word is not marked; one that is only Swedish (a gap sentence) is.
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
- **Positive feedback:** an aurora sweep on a perfect run, a coin-count animation, subtle sounds
  (mutable), encouraging copy in Swedish. Full motion, sound and voice spec in §11.6–11.8.
- **Accessibility:** full keyboard navigation, visible focus rings, `aria-live` for feedback,
  respect `prefers-reduced-motion`, contrast ≥ 4.5:1.
- **PWA:** installable, offline-capable via a service worker precaching the app shell and
  all content JSON. A new version installs in the background and waits; it takes over, with a
  reload, only once the learner is off the quiz, review or result screen, and the app checks for
  one on every return to the foreground (`src/lib/appUpdate.ts`). Manifest `id` `/swedish/`, so
  the app installs next to the other apps on `gray0072.github.io`.
