# Development log

What has already been done in the project, in chronological order. New entries are added
**at the end** of the file. This is a working log for the two of us, not a public,
versioned changelog — if one is ever needed, it can be assembled from this file later.

---

## 2026-09-04 — Concept and spec

- Discussed the concept: a site for learning Swedish on GitHub Pages, topics by level
  (SFI kurs A–D, then SVA grund delkurs 1–4), each topic with short theory/vocabulary
  plus a 10-question test drawn from a pool of ~100, and gamification on top — points are
  spent on building up Stockholm from a tribal settlement to the present day.
- Wrote **PROMPT.md** and **PROMPT_ru.md** (later renamed to **SPEC.md**/**SPEC_ru.md**,
  see the entry from the same day below) — a detailed spec: stack, folder structure,
  content data model, quiz engine logic, reward formulas, gamification, acceptance
  criteria, and 16 extra ideas beyond the original request.
- Settled the open questions:
  - repository name — `swedish`, site name — **Swedish**;
  - we teach **in Russian or English** — a single `RU/EN` switch in the header changes
    both the interface and the translations (not three languages, as first assumed);
  - SFI is a **pragmatic approximation** of the official Skolverket programme, labelled
    honestly in the interface;
  - a lesson is **no longer than 5 minutes**, otherwise it is split into numbered parts.
- Added two large sections on request ("Swedish national style + vikings/history"):
  - **visual style** — Nordic functionalism (funkis) across the whole learning surface,
    Dalarna folk art (the Dala horse, kurbits) and viking-age carving (Younger Futhark,
    the serpent band) only in the city; palette, typography, rules ("never decorate a
    quiz", "no horned helmets");
  - **historical theme** — the city's 6 eras rest on verified facts (Birka, ~2,500 rune
    stones in Uppland, the first mention of Stockholm in 1252, the sinking of the *Vasa*
    in 1628, the metro gallery), with explicit accuracy rules and a list of myths that are
    deliberately not used.

## 2026-09-04 — v1 implementation

- Built a working skeleton from scratch: **Vite + React 18 + TypeScript (strict) +
  Tailwind + Zustand + Zod + React Router (HashRouter) + Vitest**.
- **Content pipeline**: `content/` as data without code, auto-loaded through
  `import.meta.glob`, Zod schemas, question generators from vocabulary (15–20 words →
  70–100+ questions: sv↔ru/en, typing, listening, en/ett article, plural).
- **Quiz engine**: a deterministic PRNG (mulberry32) for reproducibility, weighted
  selection without repeating questions between runs, 7 question types (mc, type-answer,
  gap, order, match, listen, true-false), one retry per run, XP/coin formulas from
  SPEC.md §6.3.
- **Gamification**: 6 eras, 22 buildings with real historical facts, 5 history cards with
  sources, 8 bonus types, SRS review on Leitner boxes.
- **Other**: RU/EN switch, dark theme, save export/import, 3 demo lessons at the starting
  level (greetings, numbers 0–20, family).
- **Quality checks**: 32 unit tests (engine, grading, selection, generators, SRS), a
  content validation script (`npm run validate`), GitHub Actions (`validate.yml`,
  `deploy.yml`).
- An e2e check through headless Chromium (Playwright) exposed and let us fix a real bug:
  several Zustand selectors (`usePreviousRunQuestionIds`, `useCityBuildingLevels`)
  returned a new array/object on every call (`?? []`, an inline object literal), which
  triggered an infinite re-render through `useSyncExternalStore`. Fixed with stable
  references and `useMemo`.

## 2026-09-04 — GitHub Pages checklist and the rename to SPEC

- Ran the user's personal checklist (the `github-pages` skill). Some rules were applied
  (README rewritten in English with the live link on the first line, an MIT `LICENSE`
  added, `gh-pages` + `predeploy`/`deploy` as a manual alternative to the deployment),
  some were deliberately skipped with an explanation (no separate `SPEC.md` was created as
  a duplicate — `PROMPT.md` already played that role; the workflow was left on
  `actions/deploy-pages` rather than `peaceiris/gh-pages`, as the already tested and more
  modern option). The MUI rules were skipped as not applicable (the project uses Tailwind).
- On request, `PROMPT.md`/`PROMPT_ru.md` were renamed to **SPEC.md**/**SPEC_ru.md** — all
  cross-references and mentions in code comments were updated.

## 2026-09-04 — First deployment

- Found that the code had already been committed (two commits: "Spec", "A1") — pushed to
  `gray0072/swedish`.
- The `Validate` workflow passed right away; `Deploy to GitHub Pages` failed at the
  `actions/deploy-pages@v4` step because Pages had never been enabled for the repository.
  The user enabled **Settings → Pages → Source: GitHub Actions**; after that an empty
  commit restarted the deployment, which succeeded.
- The site is live: **https://gray0072.github.io/swedish/** — verified through headless
  Chromium (home, city, review, settings, RU/EN switching — no console errors).

## 2026-09-05 — More beginner lessons

- Added 5 new basic lessons: days of the week (plus the cultural link to the Norse gods —
  Tyr/Odin/Thor/Freya in the day names), colours (adjective agreement for en/ett/plural),
  present tense of verbs (14 verbs, including vara/kunna), food and drinks (countable vs
  uncountable nouns, fika culture), times of day (dygn, tied to the greetings lesson).
  That makes **8 basic lessons**; the level's curriculum playlist was updated.
- Found and fixed another real bug: navigating from one lesson's quiz to another's via
  client-side navigation (without a full reload), `QuizRunner` did not recreate the
  session — the questions stayed from the previous lesson, because a lazy `useState`
  initializer only runs when the component mounts. Fixed by adding
  `key={lesson.meta.id}` in `QuizPage` so React recreates the component when the lesson
  changes.
- Ran typecheck, 32 tests, content validation (8 lessons, 22 buildings), the build, and a
  visual e2e smoke test of all the new lessons and their quizzes — no errors. Committed in
  two commits (the bug fix separately from the content), pushed, CI green, deployment
  verified.

## 2026-09-05 — Everything except content

On the request "let's do the rest except content", the whole non-text roadmap was closed
in one go:

- **Illustrated city map** — instead of a grid of cards: a permanent Mälaren shoreline and
  the island of Stadsholmen (tinted to the era palette, the shape never changes — SPEC
  §11.5), buildings as flat SVG pictograms (15 icons) at the real coordinates from
  `buildings.json`, clicking a marker scrolls to the purchase card.
- **Ornament** — the Dala horse mascot (used as the loading spinner and in empty states),
  a kurbits divider, an era frame made of the "serpent band" around the heading — all only
  on the city screens; the quiz still has no decoration (SPEC §11.1).
- **Words from history cards feed the SRS.** `vocab` in `content/history/*.json` is now
  proper `{sv, ru, en}` translations instead of bare strings; when a card is read, its
  words turn into real questions (distractors come from the vocabulary of all cards) and
  go into the review deck with `dueAt` = now.
- **`/grammar`** — three reference articles (word order and the V2 rule, the en/ett
  articles, verb groups 1–4), without tests or XP — pure reference.
- **Achievements** — 9 of them; the conditions (words learned, day streak, all lessons
  completed, era reached, buildings built) are computed on the fly from statistics that
  already exist rather than stored separately, so they cannot drift from the real numbers.
  Shown on `/stats`.
- **Result sharing** — a canvas postcard (not an HTML/DOM screenshot) on a perfect run:
  the Web Share API on mobile, a PNG download as a fallback.
- **PWA/offline** — `vite-plugin-pwa`, a service worker caching the app and all content
  JSON; verified by hand — the site opens from the production build with networking fully
  disabled.
- **Code splitting** — every page on `React.lazy` + `Suspense` (with the same horse as the
  loading indicator). The main chunk dropped from 560 KB to 253 KB, and Vite's chunk-size
  warning is gone.
- **Two real bugs** were found and fixed during the e2e check:
  1. In `/review`, generated multiple-choice questions did not go through option
     shuffling — the correct answer was always item #1, which turned review into a
     guessing game. This had only worked correctly in a regular lesson test
     (`QuizRunner`), because that was the only place calling `prepareQuestion`.
  2. In markdown articles (lesson theory, `/grammar`), headings were the same size as the
     body text — the `prose` classes were used without `@tailwindcss/typography` being
     installed; that also surfaced a second layer of the same problem — the `example`
     fenced block rendered inside a standard `<pre>`, which the typography plugin gives a
     dark code-block background.
- Ran typecheck, 39 tests, content validation, the production build, e2e against the live
  built bundle (including offline mode). Committed in 7 commits by feature, pushed, CI and
  deployment green.

## 2026-09-05 — Voice selection for TTS, English by default, three more lessons

- **TTS voice selection in settings.** `lib/tts.ts` now filters the browser's voice list
  down to sv-SE and stores the user's choice (`voiceURI`) in the store; with no choice, or
  a mismatch on another device, it falls back to auto-selecting the first available
  Swedish voice as before. The UI has a dropdown plus a "Play" button with a test phrase;
  if no Swedish voices are installed at all, a hint explains how to add them (Windows
  Settings / restarting Chrome). Validated with Playwright using a stubbed
  `speechSynthesis.getVoices` (overriding the method, not the whole object —
  `speechSynthesis` is entirely read-only in a real browser) — the voice list filters
  correctly and the choice survives a page reload.
- **The default learning language is English** (it was Russian). Changed both in
  `freshSave()` and in SPEC.md/SPEC_ru.md (section 0 and §10) — the table of settled
  decisions was updated so it does not drift from the actual behaviour.
- **3 more lessons**: "Clothing" (kläder, with an explanation of why byxor/glasögon are
  always plural — like pants/glasses in English), "Weather" (väder, the impersonal "det
  regnar"/"det snöar"), and "Public transport" (kollektivtrafik — deliberately echoing the
  phrases from the metro history card, "Nästa station" / "Dörrarna stängs", added in the
  previous session). 16–18 words each, a full set of forms wherever I am confident they
  are right (where I was not, I left `forms: null` rather than guessing), generators plus
  6 hand-written questions per lesson (order/match/true-false/gap/mc). The levels'
  curriculum playlists were updated.
- The save migration was verified against a synthetic old save without
  `settings.ttsVoice` — `migrateSave` fills in `null` instead of falling back to
  `freshSave()`.
- Ran typecheck, 39 tests, content validation (11 lessons), a visual check with Playwright
  (level → lesson → quiz, settings → voice selection). Committed in 3 commits (voice,
  spec, content).

## 2026-09-05 — 15 lessons at once: 5 parallel agents

The session's context had grown large, so the content was written by 5 parallel background
agents — one per level, each with a self-contained brief (the exact Zod schema from
`schema.ts`, the reference lesson `sfi-c/transport` as a model, the specific topics, and
the rule "if you are not sure of a word form, do not write it"), with no access to this
session's history.

- Body (kroppen), Home (hemma, rooms and furniture), Animals (djur).
- Money and prices (numbers 20–100 — they did not exist anywhere before, only 0–20),
  Health/a visit to the doctor, Professions.
- Housing and renting, Government agencies and forms (personnummer, Skatteverket,
  Försäkringskassan), Emotions.
- The alphabet (with explicit emphasis on å/ä/ö as separate letters at the end of the
  alphabet, not "decorated" a/o), Personal details (a form), Telling the time
  (halv/kvart/över/i — including an explicit explanation that "halv nio" means 8:30, not
  9:30, a classic beginner trap).
- Family and relationships (deeper than `sfi-b/family`: marital status, in-laws, twins),
  Booking an appointment (boka tid), Cooking (verbs for boiling/frying/cutting/peeling
  plus kitchen utensils).

15 new lessons in total; every agent's files were isolated (its own level, its own
curriculum file) — there were no conflicts between agents, and `git status` after all five
showed only new files, with no overlap at all.

- Checked by hand: numbers 20–100, the halv/kvart explanation for telling the time, and
  word forms in a couple of lessons (bokstav→bokstäver, öga→ögon and so on — the agents
  themselves preferred not to guess where they were unsure and left `forms` empty).
- Final end-to-end check after all the agents: typecheck, 39 tests, content validation
  (26 lessons, 0 errors), a visual e2e run through one lesson from each level (lesson →
  quiz, no console errors), a review of `/tracks` — the lesson counters add up. Committed
  in 5 commits (one per level).

---

## 2026-09-05 — Levels aligned with the Swedish system, grammar per level

The project's levels are now named and arranged the way Swedish education does it, in a
single ladder:

```
SFI kurs A → B → C → D  →  SVA grund delkurs 1 → 2 → 3 → 4  →  SVA 1 (upper secondary)
```

- **Two tracks instead of three.** `sfi` (kurs A–D) and `sva-grund` (delkurs 1–4, a komvux
  course of 700 poäng = 100/200/200/200 p, entered after SFI kurs D, exiting with
  behörighet for the upper-secondary `SVA 1`). There is no separate CEFR track any more:
  the CEFR reference point survives only as a parenthetical under the level name.
- **One lesson, one level.** No more cross-tagging: the folder name, the `id` and the
  single element of `levels` always match. `scripts/validate-content.ts` now checks this,
  and also checks that every `prerequisites` entry points at an existing lesson.
- **All 26 lessons were redistributed across SFI kurs A–D** — by format they are
  vocabulary and phrase lessons, which makes them SFI material: kurs A — 9 (alphabet,
  greetings, numbers, personal details, days of the week, colours, times of day, the
  clock, the body), kurs B — 9 (family and relationships, home, animals, clothing,
  weather, food, cooking, present tense), kurs C — 5 (transport, money, health, booking an
  appointment, professions), kurs D — 3 (housing, government agencies, emotions). `order`
  and `prerequisites` were renumbered for the new sequence.
- **The SVA levels are deliberately empty for now:** a lesson there is work with a text
  (referat, argumentation, källkritik), and the project has no such lesson format yet.
- **20 grammar points for each of the 8 levels** (160 entries in `CURRICULUM.md`), with a
  progression running through them: at SFI, grammar is given as ready-made patterns
  without terminology; at SVA delkurs 1 it is systematised with metalanguage; by delkurs 4
  it reaches clause compression, hedging and language editing.
- `TracksPage` no longer hardcodes the note under the SFI track: it renders `track.note`
  from `tracks.json` for any track, so the SVA track now has its own note too. The unused
  `tracks.sfi.note` key was removed from both locales.
- A side effect of the move: lesson `id`s changed, so progress and the SRS deck in
  localStorage of existing saves will not match the old entries.
- Checks: typecheck, 39 tests, content validation (26 lessons, 0 errors), the build.

## 2026-09-05 — English as the primary language of the project

- **`AGENTS.md`** added: the repository's working agreements, with the language rule as
  the main entry — English is the primary language of every document and of the
  interface, a Russian translation lives next to the original under the `_ru` suffix, and
  the two must be updated in the same commit. `CLAUDE.md` is a short pointer to it.
- **The rule was applied to the existing documents.** `TODO.md`, `CHANGELOG.md` and
  `CURRICULUM.md` were Russian under suffix-less names: the Russian text moved to
  `TODO_ru.md`, `CHANGELOG_ru.md` and `CURRICULUM_ru.md` (through `git mv`, so the history
  follows), and English translations now hold the canonical names. `SPEC.md`/`SPEC_ru.md`
  were already a correct pair. Cross-references were rewired: English documents link to
  English ones, Russian to Russian.
- **Interface.** `src/i18n/index.ts` now derives the key type from `en.json`
  (`type Key = keyof typeof en`) instead of `ru.json`, so English is the source of truth
  for the key set; `ru.json` is a translation and must carry the same keys. Both locales
  already had the same 116 keys, and the default language in `persist.ts` was already
  `en`, so nothing changed at runtime.
- Checks: typecheck, 39 tests, content validation (26 lessons, 0 errors).

## 2026-09-05 — Bilingual theory and 20 grammar lessons for SVA grund delkurs 1

- **`theory_en.md`**: an optional English companion to `theory.md`. `LessonPage` now
  shows whichever of the two matches the study-language toggle, falling back to the other
  when only one exists — a lesson can still ship Russian-only theory (the historical
  default across all 26 SFI lessons) or carry both languages. Wired through the content
  loader, `LessonMeta`'s type (`LessonContent.theoryEn`), `scripts/validate-content.ts`
  (same ~400-word cap, checked independently per file) and `scripts/new-lesson.ts` (now
  scaffolds both files for every new lesson).
- **All 20 grammar points of SVA grund delkurs 1 got a dedicated lesson** — the first
  lessons in the project built with the new bilingual theory from the start:
  `parts-of-speech`, `sentence-elements`, `verb-groups`, `tense-overview`,
  `future-tense`, `modal-verbs-tenses`, `att-infinitive`, `main-clause-word-order`,
  `subordinate-clause-word-order`, `sentence-adverb-position`, `noun-declensions`,
  `double-definiteness`, `adjective-declension`, `adjective-comparison`,
  `pronouns-overview`, `sin-sitt-sina`, `indefinite-pronouns`, `particle-verbs`,
  `compound-words`, `punctuation-paragraphs`. Written by 4 parallel agents (5 lessons
  each), against pre-assigned ids/order/prerequisites so cross-references resolved
  regardless of completion order — the same parallel-agent approach used for the SFI kurs
  A–D content pass on 2026-09-05.
- `CURRICULUM.md`/`CURRICULUM_ru.md` updated: all 20 grammar-list checkboxes for delkurs 1
  marked done with their lesson slug, the 20 lessons also appended to the level's Topics
  list (so the Done count stays consistent with how every other level is tallied), and
  the level's Topics list still has 0 of its 25 thematic (text-based) topics — those
  remain a separate, unstarted piece of work. `content/curricula/sva-grund-1.json` added.
- Checks: typecheck, 39 tests, content validation (46 lessons, 0 errors).

## 2026-09-06 — All 25 thematic topics for SVA grund delkurs 1

- **SVA grund delkurs 1 is now complete**: its 25 thematic topics
  (`about-yourself`, `routine-present`, `past-narrative`, `future-plans`,
  `opinion-justification`, `describing-person`, `describing-place`,
  `health-symptoms-detailed`, `studying-komvux`, `reading-retelling`, `personal-letter`,
  `forms-questionnaires`, `instructions-recipes`, `dictionary-work`,
  `paraphrase-strategies`, `workday-colleagues`, `employer-talk`, `housing-contract`,
  `household-economy`, `digital-life`, `child-school-talk`, `holidays-traditions`,
  `free-time-culture`, `nature-allemansratten`, `retelling-news`) join yesterday's 20
  grammar lessons, all bilingual (`theory.md` + `theory_en.md`). Again written by 5
  parallel agents (5 lessons each) against pre-assigned ids/order/prerequisites.
- **A deliberate simplification**: a proper text-based lesson format (a reading passage
  plus comprehension questions) still doesn't exist in the project — that was flagged as
  a real gap in `TODO.md`. Rather than build it, topics like "read a short story and
  retell it" and "retell what you heard" shipped through the existing vocab/phrases
  pipeline: they teach the vocabulary and connector phrases the skill needs (sequencing
  words, reporting verbs, reported-speech word order) rather than embedding an actual
  passage with its own comprehension quiz. `TODO.md` now tracks that gap as applying to
  SVA grund delkurs 2–4, not delkurs 1.
- `CURRICULUM.md`/`CURRICULUM_ru.md`: all 25 topic checkboxes for the level marked done
  with their lesson slug; the level's Done count is now 45/45 (20 grammar + 25 topics).
  `content/curricula/sva-grund-1.json` extended with the 25 new ids.
- Checks: typecheck, 39 tests, content validation (71 lessons, 0 errors).

## 2026-09-06 — SVA grund delkurs 2 complete (45 lessons)

- **All 20 grammar points and all 25 thematic topics for SVA grund delkurs 2** now have
  a dedicated bilingual lesson, mirroring yesterday's delkurs 1 pass: passive voice,
  conditionals (real, unreal-present, unreal-past), the subordinate-clause family
  (relative/temporal/concessive/causal), participles, nominalisation, word formation,
  verb-preposition government, discourse-level grammar (text connectors, cleft
  sentences, reported speech, long-sentence word order, spoken/written norms), plus
  topics on work, benefits, housing, tax, education, argumentative writing, referat,
  formal complaints, reviews, and more.
- **Written by 9 parallel agents** (4 covering grammar, 5 covering topics) against
  pre-assigned ids/order/prerequisites, the same approach as delkurs 1 — but this run
  hit the account's session rate limit partway through: all 9 agents were terminated by
  a 429 mid-write, leaving 19 of the 45 lesson folders missing or partially written (some
  0 bytes, some missing `vocab.json`/`questions.json`, one missing all 4 non-metadata
  files). Diagnosed by diffing the directory listing against the planned 45 ids and
  re-running `validate-content.ts`; the 6 partially-written lessons were completed from
  their existing files rather than overwritten, and the other 13 were written from
  scratch directly in the main session (not re-delegated to background agents, to avoid
  re-triggering the same burst-concurrency limit).
- `content/curricula/sva-grund-2.json` added; `CURRICULUM.md`/`CURRICULUM_ru.md` updated
  (all 45 checkboxes for the level marked done with their lesson slug — both under
  "Topics" and under "Grammar", following the same double-bookkeeping convention
  established for delkurs 1).
- Checks: typecheck, 39 tests, content validation (116 lessons, 0 errors).

## 2026-09-06 — SVA grund delkurs 3 complete (45 lessons)

- **All 20 grammar points and all 25 thematic topics for SVA grund delkurs 3** now have
  a dedicated bilingual lesson — the most advanced content in the project so far, since
  this level is where the course shifts from sentence-level grammar to text-level and
  register-level phenomena: complex/nested subordinate clauses, extended noun-phrase
  agreement, impersonal constructions (`det`/`man`/the `-s` passive), modality and
  certainty (`måste/borde/lär/torde/kanske`), subjunctive remnants (`vore`, `må`),
  participial phrases, theme/rheme and fundament choice, nominal vs. verbal style,
  loanword morphology, advanced punctuation and quotation formatting, three-way register
  (formal/neutral/colloquial), and proofreading technique — plus topics on institutions
  (the Swedish model, elections, courts, ARN), media literacy and fact-vs-opinion,
  advanced argumentation/discussion/presentation, and literature/poetry vocabulary.
- **Written by 5 parallel agents** (2 handling 10 grammar lessons each, 2 handling 10
  topic lessons each, 1 handling the final 5 topics) — fewer, larger agents than the
  9-agent split used for delkurs 2, specifically to reduce the concurrent-request burst
  that had tripped the account's session rate limit partway through that run. Each agent
  was also instructed to finish one lesson's all 5 files before starting the next, so an
  interruption would leave clean partial progress rather than empty/1-file folders. No
  rate-limit interruption happened this time; all 5 agents completed cleanly.
- A couple of the agents caught and fixed problems in the task brief itself rather than
  reproducing them: one corrected a wrong prerequisite id
  (`sva-grund-2/instructions-recipes` doesn't exist; the real id is
  `sva-grund-1/instructions-recipes`), one corrected an inaccurate claim about `ju...
  desto` word order (only the `desto`-clause gets V2 inversion, not both halves), and one
  swapped out weak loanword-morphology examples for genuinely irregular ones (`museum →
  museer`, `faktum → fakta`, `drama → dramer`) after checking which loanwords actually
  resist the five native declension classes.
- `content/curricula/sva-grund-3.json` added; `CURRICULUM.md`/`CURRICULUM_ru.md` updated
  (all 45 checkboxes for the level marked done with their lesson slug, under both
  "Topics" and "Grammar", per the double-bookkeeping convention from delkurs 1-2).
- Checks: typecheck, 39 tests, content validation (161 lessons, 0 errors).

## 2026-09-06 — Fixed a build-breaking content bundle (`vite.config.ts` manualChunks)

- **The production build was failing.** `src/content/loader.ts` eagerly imports every
  lesson file (161 lessons and counting) via `import.meta.glob(..., { eager: true })`,
  which Rollup was merging into one 2.33 MB `registry-*.js` chunk. `vite-plugin-pwa`'s
  service-worker precache step refuses any single asset over its 2 MiB default limit, so
  `npm run build` errored outright after the delkurs 1-3 content pass pushed the chunk
  past that line (it had only been a 500 kB *warning* before).
- **Fix: `build.rollupOptions.output.manualChunks` routes each course level's lesson
  files into their own chunk** (`content-sfi-a.js`, `content-sva-grund-2.js`, etc.)
  instead of one shared `registry` chunk — a build-config-only change, zero application
  code touched. Considered and rejected converting the content API to async/lazy-loaded
  per level instead: `findQuestionById` (the SRS review deck) and the achievements system
  need to search across every lesson regardless of level, so lazy-per-level loading
  wouldn't actually reduce what the Review/Stats pages load, while touching the 12 files
  that consume `getContentRegistry()` and adding loading-state handling everywhere.
  `manualChunks` gets the real, build-breaking problem (one oversized file) fixed with
  no new failure modes.
- Verified past the build itself: served the built `dist/` via `vite preview`, fetched
  the `content-sva-grund-2` chunk directly over HTTP and confirmed it parses as valid JS
  and contains real lesson content, and confirmed `registry-*.js` statically imports all
  7 existing per-level content chunks (sva-grund-4 doesn't exist yet, as expected).
- Also raised `build.chunkSizeWarningLimit` to 750 kB — the three `sva-grund-1/2/3`
  content chunks (45 lessons each) legitimately sit around 630-690 kB, which is real
  content, not a chunking regression.
- Checks: typecheck, 39 tests, clean build (0 warnings), PWA precache succeeds (37
  entries, 2785 KiB).

## 2026-09-07 — SVA grund delkurs 4 complete: the whole SVA grund track is done

- **All 20 grammar points and all 25 thematic topics for SVA grund delkurs 4** now have
  a dedicated bilingual lesson, finishing the last of the four delkurser. Delkurs 4 gives
  the course's final grade and behörighet for the upper-secondary `Svenska som
  andraspråk 1`, so most of its grammar points are capstone systematisations of
  delkurs 1-3 rather than new sentence grammar: a full verb-system reference table, a
  summary of every subordinate-clause type, a summary of every conditional type, plus
  academic/formal-register topics new to this level (nominalisation in academic/business
  text, hedging language, evaluative vs. objective wording, referatteknik and what
  counts as plagiat, topicalisation for emphasis, the historical present as a literary
  device). Its topics look past the course itself: university applications, a polished
  CV/portfolio, the argumentative essay and utredande text in full, and a final project
  combining a written text with an oral defence.
- **Written by the same 5-agent, larger-batch approach as delkurs 3** (2×10 grammar,
  2×10 topics, 1×5 topics), each finishing one lesson's full 5 files before starting the
  next. No rate-limit interruption this run either — all 5 agents completed cleanly, one
  self-caught and trimmed a `theory_en.md` that came in over the 450-word hard cap
  before it was even flagged externally.
- **SVA grund delkurs 1-4 is now complete end to end**: 206 lessons total, 80 of the
  160 planned grammar points now have a dedicated lesson, 100 of the 100 SVA grund
  thematic topics are written. `content/curricula/sva-grund-4.json` added;
  `CURRICULUM.md`/`CURRICULUM_ru.md` updated (all 45 checkboxes for the level marked
  done, plus a rewritten top-of-section summary reflecting the whole track's
  completion); `TODO.md`/`TODO_ru.md` collapsed the per-level "delkurs N has no lessons"
  bullets into a single note that the still-undesigned real text-lesson format is now a
  deliberate simplification repeated across all 100 SVA grund topics, not a per-level gap.
- Also bumped `vite.config.ts`'s `chunkSizeWarningLimit` from 750 to 800 kB: delkurs 4's
  content chunk (45 lessons) lands at 757 kB, legitimately sized content under the same
  per-course `manualChunks` split from the previous entry.
- Checks: typecheck, 39 tests, content validation (206 lessons, 0 errors), clean build
  (0 warnings), PWA precache succeeds (38 entries, 3543 KiB).

## 2026-09-07 — Curriculum plan: 25 grammar points per level, and four missing everyday topics

- **Every level's grammar list grew from 20 to 25 points** (160 → 200 planned), so each
  of the eight levels now plans 25 topics *and* 25 grammar points. The new points fill
  the gaps the 20-point plan left: kurs A got word stress, `det här är`, the first time
  words, `Vad kostar det?` and `och`/`men`; kurs B `det finns`, routine reflexives,
  quantity words, `vilken/vems` and `tycker om`/`gillar`; kurs C the `-s` passive on
  signs, numbers in dates and percentages, degree/frequency adverbs, indirect questions
  and time expressions; kurs D `vore`, impersonal `det`, comparatives, `o-`/`miss-`
  word formation and written punctuation; SVA grund delkurs 1 the bare noun, formal
  subject `det`, adverb formation, numerals read aloud and spelling/vowel length;
  delkurs 2 embedded-question word order, paired conjunctions, quantifiers in
  statistics, sequence of tenses and prepositional adverbials; delkurs 3 apposition,
  existentials and the definiteness constraint, generic reference, the scope of
  negation and phase verbs; delkurs 4 the long period, ellipsis, restrictive words,
  numerical precision and how a concept is defined. The 20 new SVA grund points
  (21-25 in each delkurs) have no lesson yet — that is the only sense in which the
  track is no longer "complete", and the summary paragraph now says so.
- **Four everyday topics that were missing from the whole programme** were added, each
  paid for inside its own level so every level stays at exactly 25 topics: kurs B gained
  a restaurant/café topic (ordering, the bill, fika) in place of "Pets and taking care
  of them", which the done `sfi-b/animals` lesson already covers; kurs C gained a
  police-report topic (theft, lost documents) and a dentist/tandvård topic, paid for by
  dropping "Transport: tickets, fines, delays" (folded into the done `sfi-c/transport`)
  and merging "Shopping: prices, discounts" with "Complaints and returning goods"; kurs
  D gained online shopping (delivery, returns, ångerrätt), paid for by merging the
  employment contract with unions and labour rights — the same pairing `sva-grund-2`
  already uses. No `[x]` item was touched: only planned, unwritten topics were moved.
- `TODO.md`/`TODO_ru.md`: the grammar-coverage bullet now reads 80/200 points with a
  dedicated lesson, and names the 120 that do not have one (all 100 SFI points, by
  design, plus the 20 new SVA grund ones).

## 2026-09-07 — SFI kurs A finished: 16 lessons by 4 parallel agents

- **SFI kurs A is the first complete course** — topics 10-25 were all written in one
  pass, taking the level from 9 to 25 of its 25 planned topics (206 → 222 lessons
  overall). Written by 4 parallel background agents, 4 lessons each, on the pattern from
  the 2026-09-05 entry: a self-contained brief per agent (the Zod rules from
  `schema.ts`, `sfi-a/colors` and `sfi-a/clock` as the model lessons, and the standing
  rule "if you are not sure of a word form, do not write it"), no access to this
  session's history, and fixed slugs/orders/prerequisites handed out up front so no two
  agents could touch the same folder. The index files (`content/curricula/sfi-a.json`,
  `CURRICULUM*.md`, `TODO*.md`, this file) were kept out of the agents' hands and updated
  centrally afterwards — that is what made 16 parallel writers conflict-free.
- Classroom instructions (the imperative as a ready-made pattern), simple yes/no
  questions (inversion, and `Jo` as the answer to a negative question), reading signs
  (`ÖPPET`, `INGÅNG`, `DRA`/`TRYCK`, `RÖKNING FÖRBJUDEN` vs `TILLTRÄDE FÖRBJUDET`),
  emergency phrases (112 for ambulans/brandkår/polis, plus 1177 for advice that is *not*
  an emergency).
- Digits on the phone (telefonnummer, riktnummer, and personnummer as `YYMMDD-XXXX` read
  one digit at a time), months and seasons (lower case — the headline rule), the Swedish
  calendar (`2026-09-07` big-endian on every form, `den 7 september` in running text,
  `den sjunde september` aloud, and `vecka 37` per ISO 8601), shapes and sizes (reusing
  the adjective table from `colors`, plus the irregular `liten / litet / lilla / små`).
- Shopping phrases (`Vad kostar det?` → `Det kostar … kronor`, card as the norm and the
  real `Vi tar inte kontanter` sign), directions (`rakt fram`, `till höger/vänster`),
  verbs of movement (with the `gå` on foot vs `åka` by vehicle trap, and the fact that
  the present tense does not change with the person), school and stationery items (the
  definite form as an ending glued on the back: `en bok → boken`).
- Countries and nationalities (`Jag kommer från Sverige. Jag är svensk. Jag talar
  svenska.` — and that country names are capitalised while nationalities and languages
  are not), how you feel (`Jag mår …`, and `Jag har ont i` + the *definite* body part,
  reusing the exact forms from `sfi-a/body`), like/dislike (`gillar` / `tycker om`,
  `inte` after the verb, and `bra` vs `gott`), and a simple daily routine — the first
  connected account, built on `först … sedan …` and on the verb staying second after a
  fronted time expression.
- Each lesson is the standard five files, so **every new kurs A lesson is bilingual from
  the start** — `theory.md` (RU) *and* `theory_en.md` (EN), 16-23 vocabulary items, and 9
  hand-written questions on top of the four generators. The nine older kurs A lessons
  still have Russian-only theory, which is now the level's only inconsistency.
- Two accuracy catches worth recording: an agent's first draft of the imperative rule
  claimed the final `-a` always drops (wrong — `lyssna → Lyssna!`) and was rewritten to
  the accurate, terminology-free version (`-ar` present → command equals the infinitive;
  `-er` present → the `-a` drops); and `kvitto` was entered as **ett** kvitto against the
  brief, which had it wrong. Agents left `forms` empty wherever they were unsure, as
  instructed — `papper` (both `pappret` and `papperet` exist), `suddgummi`, `rea` and
  every proper noun and phrase carry none.
- Checks: content validation (222 lessons, 0 errors, 0 warnings), typecheck, 39 tests,
  clean build with 0 warnings (`content-sfi-a` grows to 275 kB, well inside the 800 kB
  `chunkSizeWarningLimit`), PWA precache 38 entries / 3744 KiB. Spot-checked by hand
  against the agents' reports: every verb paradigm and verb group in `movement-verbs`,
  the nationality/language pairs (including `Syrien`/`Irak` → `arabiska` and `Iran` →
  `persiska`), that 2026-09-07 really is Monday of ISO week 37, the `Ja`/`Jo` split, and
  the imperative table.

## 2026-09-08 — SFI kurs A's grammar plan finished too: 19 dedicated grammar lessons

- **SFI kurs A is now the first level complete on both axes** — all 25 topics (done
  yesterday) and now all 25 grammar points. This is new territory for SFI: until now
  only SVA grund's delkurser had dedicated grammar lessons (the standing plan for SFI
  was "grammar threaded through topic theory, no dedicated lesson" — see the TODO entry
  this replaces). 241 lessons in total now (222 → 241).
- Same 4-parallel-agents pattern as yesterday, split by topic area (sounds/pronouns,
  sentence structure, nouns, prepositions/style) rather than by curriculum order, each
  agent getting exact slugs/orders/prerequisites up front so no folder collided. The one
  new constraint in the brief: **zero grammatical terminology**, even though the model
  lesson (`sva-grund-1/sin-sitt-sina`) freely uses "subject" — kurs A's own rule (drill
  the pattern, don't name it) had to survive the jump from topic lessons to grammar
  lessons.
- 19 of the 25 points got a new lesson; the other 6 were already fully taught by a topic
  lesson written the day before, so they are marked done **by reference, not
  duplicated** — exactly the move SVA grund uses when a grammar point and a topic
  coincide: the alphabet, yes/no-question inversion, colour adjectives, the classroom
  imperative *and* the polite `kan` request (both point to `classroom-instructions`,
  which already had `Kan du upprepa?` etc.), and `Vad kostar det?`. The 19 new lessons
  were appended to the level's Topics list as items 26-44, mirroring exactly how SVA
  grund's delkurs 1-4 append their grammar-dedicated topics past item 25.
- Sounds and pronouns: the sj-/tj-/soft-k sound families, long vs. short vowels
  (`vit`/`vitt`, one letter vs. doubled), the seven personal pronouns, `heter/bor/
  kommer/talar` as same-for-every-person ready-made forms, and `är`/`har` as the two
  most useful glue words for talking about yourself.
- Sentence shape: statement order as a fixed "who → action word → the rest" shape,
  wh-questions as its mirror image ("question word → action word → who"), `inte`
  dropped in right after the action word (with fresh examples, deliberately not
  repeating `simple-questions`'s `Jag förstår inte`), and `och`/`men`/`eller` as glue
  words joining two short sentences.
- Nouns: `en`/`ett` as a first encounter (learn the little word and the noun as one
  unit), the definite form as an ending glued to the back rather than a separate word
  for "the", plural recognition (deliberately recognition-only, not full declension
  classes — that stays SVA grund's job), `min`/`mitt`/`mina` as the same en/ett/plural
  split the learner already has, and numbers in personal details other than a phone
  number (age, a street/apartment number) so it doesn't overlap `phone-numbers`.
- Prepositions and style: `i` (inside a bigger place) vs. `på` (an address, a specific
  spot), `på` + a day name, word stress shown by capitalising the stressed syllable
  (`MÅNdag`, `arBEtar`), `det här är`/`det där är` as invariant pointing phrases (built
  on the `colors` vocabulary), and the four first time words `nu/idag/imorgon/igår`
  with the fronted-time-word order pattern shown side by side, kept in the present
  tense throughout as instructed.
- Checks: content validation (241 lessons, 0 errors, 0 warnings), typecheck, 39 tests,
  clean build with 0 warnings, PWA precache 38 entries / 3912 KiB. Spot-checked by hand:
  the sj-/tj-/g-before-front-vowel sound table, the vowel-length minimal pairs, every
  noun's `forms` in `plural-recognition` (bilar/böcker/hus-unchanged/barn-unchanged all
  verified), and the `inte`-placement pattern against `simple-questions` for overlap.

## 2026-09-08 — SVA grund delkurs 4's grammar plan finished: the second level complete on both axes

- The same day as SFI kurs A closed its grammar plan, **SVA grund delkurs 4 closed
  its own last 5 grammar points (21-25)** — the only points across all of SVA grund's
  four delkurser that had a `theory_en.md`-bilingual dedicated-lesson convention
  already established but no lesson yet. 246 lessons in total now (241 → 246). Delkurs
  4 becomes the second level, after SFI kurs A yesterday, complete on both the Topics
  and the Grammar plan.
- Two parallel agents (3 lessons + 2 lessons, split by theme rather than evenly), each
  handed the exact model lesson (`sva-grund-4/hedging-language`, all five files) to
  copy the register and file shape from — this level keeps full grammatical
  terminology, unlike SFI kurs A's terminology-free rule from the day before.
- The long period (point 21): the stylistic choice between coordination (`och`, `men`
  — additive, plainer, more spoken) and subordination (`eftersom`, `som`, `vilket` —
  hierarchical, denser, written) for the same content, plus the risk of an overlong,
  over-embedded sentence.
- Ellipsis (point 22): the companion technique to `cohesion-reference`'s pronominal
  reference — instead of pointing back with `det`/`vilket`, simply drop the repeated
  part: a shared subject after `och`, the repeated verb in an `än`-comparison
  (`Han är längre än hon.`), or almost the whole sentence in a short answer. Built to
  not repeat `cohesion-reference`'s own examples.
- Emphatic and restrictive words (point 23): the restrictive family `endast`/`enbart`
  (written register) vs. the everyday `bara`, and the emphatic family `just`/`till och
  med`/`själva`.
- Numerical precision and hedging (point 24): three registers for a figure in text —
  exact (`exakt`), approximate (`cirka`, and the precise contrasting pair `drygt`
  "just over" / `knappt` "just under"), and hedged/vague (`en betydande andel`) — with
  the same fact stated in all three side by side.
- Definitions and terminology (point 25) — **the last grammar point of the entire
  200-point SVA grund plan**: the standard Swedish frames for introducing a concept
  (`X är...`, `X innebär att...`, `Med X menas/avses...`, `X kan definieras som...`)
  and marking a defined term on first mention.
- The 5 new lessons were appended to delkurs 4's Topics list as items 46-50, exactly
  mirroring how points 1-20 already sit at items 26-45 — the same SVA grund convention
  used for SFI kurs A's grammar lessons yesterday. Grammar-points-with-a-dedicated-
  lesson stands at 110/200: delkurs 1-3 still carry their own 15 unwritten points
  (21-25 each); that, SFI kurs B/C/D's still-unwritten topics, and the undesigned
  real text-lesson format remain the frontier.
- One infrastructure fix: `content-sva-grund-4`'s chunk grew to 843 kB with the 5 new
  lessons, past the 800 kB `chunkSizeWarningLimit` set on 2026-09-07 — bumped to 900 kB
  in `vite.config.ts`, same legitimate-content reasoning as before, still well under
  the PWA plugin's 2 MiB precache cap (which grew to 3999 KiB across 38 entries).
- Checks: content validation (246 lessons, 0 errors, 0 warnings), typecheck, 39 tests,
  clean build with 0 warnings after the chunk-limit fix. Spot-checked by hand: the
  `drygt`/`knappt` "just over"/"just under" contrast, the four definitional frames,
  and that `ellipsis-repetition-avoidance` doesn't reuse `cohesion-reference`'s
  examples.

## 2026-09-13 — Curriculum plan: a coverage review, and SFI kurs D rebuilt as an A2 course

- Went over all 400 planned items level by level and compared them with the 262 lessons
  that exist on disk. The index itself is clean — every written lesson has a line, every
  line with a slug has a folder — so the review was about the plan, not about drift.
- What the numbers showed: the ladder is upside down. The top (SVA grund delkurs 1-4,
  roughly B1) is 185/200 written, the middle (SFI kurs C and D, A1+/A2) is 8/100, and of
  the SFI ladder's ~100 grammar points only 20 exist (19 in kurs A, 1 in kurs B). The
  SFI half also carries only 1115 of the project's 2827 unique words, though A1-A2 is
  where vocabulary breadth matters most.
- **Gaps no level covered at all** now have a slot: the genitive `-s` (kurs B, and again
  in a longer noun phrase in kurs D), deponent and reciprocal `-s` verbs (`träffas`,
  `ses`, `hoppas`, `trivs`, `minns` — kurs C), and the imperative of all four verb groups
  (kurs D). Realia that appeared nowhere in the plan went into existing lines: `id-kort`
  and `folkbokföring`, `körkort`, `växla`/`valuta`, Systembolaget, VAB.
- **Pronunciation no longer ends at kurs A**, where its three lessons used to be the
  whole of it: kurs B gets sentence melody and vowel length, kurs C word accent 1 and 2,
  kurs D understanding a normal pace (`dom`, `ja`, `å`), SVA grund delkurs 3 prosody in
  connected speech.
- **SFI kurs D was rebuilt.** Its thematic half repeated SVA grund delkurs 2-3 almost
  item for item (tax return, rental-contract clauses, employment contract and union, CV
  and cover letter, interview, consumer rights, elections, business email) and had no
  everyday life in it at all. Those stay in SVA grund, which teaches them as text work;
  kurs D now takes the official topics in their everyday version (a bill to read, a
  declaration you only approve, a short message to a landlord) next to vardagsliv the
  level was missing: Sweden's geography, sport and föreningsliv, food culture, a sick
  child and VAB, the house and the neighbours, workplace habits. Its grammar half gave up
  five points that belong to SVA grund (participles as modifiers, nominalisation, the full
  picture of double definiteness, `vore`, `ju … desto`).
- **Unwritten duplicates merged, and the freed slots reused.** Kurs B's two adjective
  points became one and its two number points became one; kurs C merged the definite
  adjective with double definiteness and merged the emergency call with the
  `polisanmälan`, and dropped `det finns`/`det är` (kurs B and SVA grund delkurs 1 both
  teach it); SVA grund delkurs 3 dropped its fourth pass at `det finns`.
- **No lesson was written, renamed or removed** — only unwritten items changed. Written
  lessons that read as duplicates in the plan (the four conditional lessons, delkurs 4's
  two proofreading lessons, the referat chain) turned out to differ in content, so only
  their lines were sharpened to say how. Every level still holds exactly 50 items, and a
  check confirms all 262 written lessons are still referenced and nothing dangles.

---

## 2026-09-20 — The island put back in the water, and screenshots generated from the app

- **The city scene's framing was broken and is now fixed.** The water was a strip across the
  bottom third of the frame (`y = 600…900`) while the island lived at `y ≈ 156…492`, so the
  island hung in the sky above a detached lake. One waterline, `WATER_LINE = 260` in `iso.ts`,
  now governs the whole picture: sky above it, one unbroken body of water from it to the
  bottom edge, and the island (`ORIGIN.y` moved 300 → 480) sitting in the middle of that
  water. Sky, horizon, water and the boat routes all derive from that one number.
- **The island reads as land now.** Its outline was the walkable set's convex hull — a hard
  decagon; it is now that hull with per-vertex seeded jitter, closed with a Catmull-Rom
  spline. It also has thickness: a shadow cast on the lake, a rock slab extruded down by
  `ISLAND_DEPTH = 26`, the grass surface on top, and a shallows ring in the water around it.
- **Water gained depth.** Distance haze at the far edge, a deep tone gathering toward the
  viewer, and wave rows that grow from fine ripples at the horizon to the largest in the
  foreground. The wave scroll was also jumping every cycle — it shifted 400 units against a
  600-unit wave period; it now shifts exactly one period.
- **Boats moved to the far water**, where they pass behind the island instead of sailing
  through empty foreground that the island would have swallowed.
- **`npm run screenshots`** (`scripts/screenshots.ts`) regenerates `docs/screenshots/` from
  the running app: it boots the dev server, seeds a throwaway save with every era unlocked
  and every building at its cap, and drives the installed Chrome through `playwright-core`.
  The README's city shot was redone this way, and ten new ones added — one per era, each
  showing that era finished.
- **A link to the repository** sits in the top-right corner of the header, next to the language
  select: the GitHub mark, inlined as one SVG path rather than imported from `lucide-react`,
  whose brand icons are deprecated upstream and due to be removed in v1.0.
- **The header menu no longer overflows.** It held seven destinations and ran out of room, so
  the three that are not part of the core loop — review, stats, reference — moved out of it.
  They now sit as links in the Topics page header, beside the reference link that was already
  there, and are repeated at the foot of the Home page; `secondaryNav.ts` is the one list both
  render. The header and the mobile bottom bar are left with home, topics, Stockholm and
  settings. No route changed — only the way in.
- **A locked era now shows what it will bring.** Picking an era the learner has not unlocked
  used to give a single "needs more XP" line and nothing else; it now lists that era's
  buildings below it in a read-only variant of the building card — name, description, perk,
  cost, level cap and what has to be built first, with no button to press. History cards stay
  hidden: those remain the reward for getting there.
- **Word-order questions keep the pool still.** Tapping a word used to remove it from the list,
  so every word after it jumped one place left; it now leaves an invisible placeholder of the
  same size, and the rest stay where the learner saw them.
- **Picked Swedish words are spoken.** In a test, a Swedish word is pronounced as it is chosen:
  word-order tokens, the Swedish column of a match question, and multiple-choice options that
  are Swedish text. Listening questions stay silent on a pick — there, hearing each option
  would give the answer away.
- **A new building gets fireworks.** Building something, or raising its level, launches a full-screen fireworks show of about ten seconds over the page, with a burst sound
  synthesized for each shell as it opens, panned to where it opened. The canvas ignores the
  pointer, so building can go on under it; `prefers-reduced-motion` skips the show and keeps
  only the build chime, and the sound setting mutes the bursts.
- **Opening a course scrolls to where the learner left off** — the first topic not yet passed.
- **Example sentences under vocabulary words are spoken on a tap.**
- **Motion across the app**, kept to SPEC §11.6 — calm, short, ease-out:
  - each page rises in on navigation, and the lists of courses and topics stagger in;
  - cards that are links lift slightly under the pointer, and buttons press in on a tap;
  - in a quiz the next question slides in, feedback and hints fade in, a correct answer pops,
    and picked words and matched pairs pop into place — nothing is added as ornament;
  - the result screen counts XP and coins up from zero, the party popper bounces in on a pass,
    and a perfect run throws a handful of coins out of the coin figure (SPEC §10's coin-count
    animation and §11.6's gold coins, both missing until now);
  - XP and coins in the wallet bar count to their new value and swell once when they change;
  - on the city map a building that has just been built or upgraded grows out of its plot
    (§11.6's "the building carves itself in"). It runs at the `calm` motion setting too, since
    it is a reaction rather than ambient motion, and is dropped at `off`. Fireworks are
    skipped at `off` as well.

  `prefers-reduced-motion` switches all of it off, as before.
- **The README was redone for GitHub.** It opens with a banner, `docs/banner.png`, rendered
  from `docs/banner.html` at 1280×640 so it also works as the repository's social preview.
  Under the banner are links to the app and the main documents, CI and licence badges, and a
  row of headline numbers. The screenshots sit in tables, and the ten eras in a single
  five-wide grid. The feature list is brought up to date (ten eras rather than six, the
  reference section, dialogues, perks, PWA), and the documents are listed in one table. Build,
  cloud sync, screenshots and project structure moved into collapsible sections.

## 2026-09-26 — Grammar spread through each course, and every building gives something

- **Grammar is no longer one block at the end of a course.** Within each of the eight
  courses, grammar lessons are interleaved with vocabulary and phrase lessons, each strand
  keeping its own order of difficulty, and no lesson comes before a prerequisite in the same
  course. The `order` fields and `content/curricula/*.json` were renumbered to match.
- **Grammar lessons carry a "Grammar" badge** in the course list and on the lesson page.
- **Opening a lesson starts at the top of the page**, instead of keeping the scroll position
  of the course list it was opened from.
- **The `cosmetic` perk is gone.** The hut now gives +2 kr a day and the rock carving +4 cards
  per review session, so no building card says "no effect on learning" any more.

## 2026-09-26 — Example lines in theory: one line, one dash rule, audio everywhere

- **Example blocks no longer break.** An example line is split at the first spaced em dash
  into Swedish and translation. Hard-wrapped lines rendered their tails as separate rows
  with their own speaker buttons, dialogue lines starting with `—` had no Swedish to speak
  ("— Tack för hjälpen! — Varsågod!" showed a button that said nothing), and an em dash
  inside a Swedish sentence cut it in half. 105 theory files were fixed: wraps joined,
  Swedish-side dashes turned into the tankstreck `–`, and a few mixed lines rewritten by hand.
- **The dash rule** (SPEC §5.3): the Swedish side never contains an em dash; a dash in Swedish
  is `–`, as Swedish typesetting uses it anyway; the translation may contain anything. The
  same `–` is now used in the `sv` fields of vocab, questions and dialogues (95 places).
  `npm run validate` rejects the broken shapes.
- **The speaker reads cleaner text**: no ✓/✗ marks or leading dialogue dash, and arrows and
  slashes become pauses, for every speaker button in the app.
- An example row now wraps as one paragraph next to its button instead of two squeezed columns.

## 2026-09-26 — Notes are never spoken, and quizzes stop tripping over homographs

- **One bracket rule for Swedish text** (SPEC §5.3): `[…]` is a note or a placeholder, shown
  as a small muted label and never spoken; `(…)` is real Swedish, spoken, and optional in a
  typed answer. Notes that were in round brackets moved to square ones: the six accent pairs
  (`anden [accent 1]`), `gå [om buss/tåg]`, `de [uttalas dom]`, `å [för och]`.
- **Typed answers accept what a person would type**: "tacka nej" for `tacka nej (till)`, any
  name for `[namn]`, either word for `bäste herr/fru`, and no note to type.
- **Homographs no longer break multiple choice.** "man" (one) and "man" (a man), or "hyra"
  the verb and the noun, used to appear as two identical options — or as two right ones, or
  as an unanswerable listening question. The generator now skips a distractor that looks or
  sounds like the answer, or like another distractor.
- `npm run validate` now checks all ~24 000 questions: no two options that look (or, for
  listening, sound) the same, and every typed answer accepts the lesson's own spelling.
- The accent lesson says honestly that the device voice reads both words of a pair the same.

## 2026-09-26 — One id format for questions, stale ids dropped from saves

- **Every question id is now `<level>/<slug>/<local>`** (SPEC §5.5). Handwritten ids had
  grown four shapes (`q-<slug>-gap-1`, `q-alpha-order-1`, `q-p5d-gap-1`, `<slug>-mc-1`), and
  56 of them were shared by two lessons — `sfi-b/family` and `sfi-b/family-relations` both had
  `q-fam-order-1`, so their review progress was mixed up. All 3 956 were rewritten to a local
  `<type>-<n>` (`mc-1`, `gap-3`), which the loader prefixes with the lesson id; generated
  questions follow as `<level>/<slug>/gen-…`. The schema rejects any other local id, and the
  loader and `npm run validate` reject a lesson whose id, slug or first level disagrees with
  its folder. Lesson ids were already `<level>/<slug>` everywhere.
- **Loading a save drops ids the content no longer has** — lessons, SRS items, buildings,
  history cards and dialogues — from localStorage, an imported file and the cloud alike.
  Review progress from before this change is discarded with the old question ids.

## 2026-09-26 — 36 achievements with tiers, medals and progress

- **Achievements grew from 9 to 36**, with 118 tiers between them (SPEC §8.6), in five groups:
  words, lessons, habits, city and history, and secrets. New ones include Memory master
  (words taken to the last review box), Learning from mistakes, Unbroken chain (correct
  answers in a row), Marathon (lessons in one day), Stubborn (passing a lesson you had
  failed), Swedish holidays (studying on midsommarafton, Lucia, kanelbullens dag…), Patron,
  Piggy bank, and hidden ones — Night owl, Early bird, Fika break, Welcome back, and Lagom
  for passing on exactly the pass mark.
- **Tiers and progress.** Each achievement is a medal coloured by its tier — copper, silver,
  gold, aurora, amethyst, star — with a ring filling towards the next tier, a bar with
  "34 / 100", tier pips, and a rosette once every tier is done. The Stats page groups them,
  shows totals and the most recently earned medals; secrets stay "???" until found.
- **Computed vs stored.** Everything the save already knows is computed live; only events
  nothing else records (active days, review sessions, time of day, holidays, audio plays…)
  are counted in `save.achievements`, together with the highest tier reached — so a medal is
  never taken back when a streak breaks or coins are spent. Cloud merge and pruning know the
  new field; an older save gets every tier it already qualifies for on first load.
- **Each tier pays coins once** (10–300 by rank, ~6 300 in total) and is announced with a
  toast and a small bell sound; many at once collapse into one summary.
- Descriptions pluralise properly in both languages ("1 lesson", "3 урока", "5 уроков").
- **Achievements earned in a lesson get a ceremony on the result screen**, Duolingo-style: a
  full screen per unlock where the medal spins in over turning rays, sparks fly, the new
  tier pips fill, and the coins and the next level's goal appear; Continue or Enter moves on.
  Afterwards the result card keeps an "Earned in this lesson" row — tap a medal to replay it.

## 2026-09-27 — Next lesson, course icons, a town that comes running

- **"Next lesson" means the next one still to do.** After a test, the button skips lessons
  already passed and wraps round to a gap left earlier; the home page and the foot of the
  city offer the first lesson not yet passed, in real course order (SFI A→D, then SVA 1→4 —
  the old home card sorted across courses and could suggest the wrong one).
- **Course icons**: each course has its own icon and colour, read as a journey (sprout,
  footsteps, bike, train, compass, mountain, sailboat, graduation cap), on the course list
  and the course page.
- **Lesson cards** always put their tags on their own row, so phones no longer mix them in
  with the kind badge and minutes.
- **City**: an era with every building at max level carries a check mark on its tab; the
  era strip scrolls to the selected era; residents run to a new or upgraded building — two
  pitch in, the rest cheer — then go back to their walk (CITY_VISUALS_LIFE.md §5a); an
  upgrade plays a brighter "ta-da", and the fireworks start after the sound, not over it.
- **Match questions**: four had pairs that fitted more than one way ("Jag bor / Han jobbar"
  with "i Malmö / i Stockholm" and similar); they were rewritten so each half has one
  clear partner. Repeated right-hand sides (en/ett, min/mitt…) are graded by text, so
  either identical button counts.
- **Dialogue phrases in review are gap-fills now.** "What does «cutta scope» mean?" offered
  whole-line translations from unrelated scenes, so the answer gave itself away on one word.
  Now the line is shown with the phrase blanked and its translation as the clue, and the
  options are key phrases of other dialogues, cased to fit the gap.

## 2026-10-04 — Honest "you can build", walkers the right way up, checked answers in colour

- **The result screen only offers what the city will actually sell.** "You can now build …"
  checked coins alone, so it named buildings of eras still locked (the sea gate, the wood
  city) or ones whose prerequisite was missing. It now uses the city's own rule — era open,
  requirements standing, not maxed, affordable — and says "upgrade" for a building that
  already stands.
- **The link lands on the building**: the city opens on its era, scrolls to its card and
  rings it for a moment. After building or upgrading, the page scrolls back up to the map,
  where the new building rises.
- **City map fixes**: walkers were drawn upside down (body on top, the head below with the
  hood sticking out of it — "a rectangle on a circle"); the foreground reeds swung across
  the water instead of bending; the ambient flag jumped sideways every 350 ms, and the
  rotor and beacon turned round a far-away point. All four pivoted on world coordinates
  inside a self-relative transform box. The flag also got a pole, so it no longer hangs in
  the air beside the city wall.
- **Checked answers are coloured**: the picked option turns green or red; after a wrong
  final answer the right option gets a dashed green outline (not while a retry is still on
  offer). Typed answers and word order get the same green/red border, and the "Correct!"
  panel is green instead of grey.
- **Typed answers with a frame hint**: a hint like "Det är viktigt att ___" invites typing
  only the missing words, but the check wanted the whole sentence, so "laga mat" was
  marked wrong. Now both the missing words and the full sentence are accepted.
- **Synonyms in typed answers**: "работать" is both *arbeta* and *jobba*, but a typed
  answer accepted only the lesson's own word. Any word another lesson gives the same
  translation now counts as right too.
- **Word order with repeated words**: in "Jag har en son och en dotter" the two "en"
  tokens were told apart by position, so placing the other "en" first was marked wrong.
  Order is now checked by the words themselves.

## 2026-10-07 — A city worth saving for: upgrades you can see, a growing town, goals in lessons

- **Every building's upgrades were checked level by level**, and the ones that barely changed
  were redrawn so each level reads from across the island. The campfire grows a cooking spit
  and then a carved gathering pole; Stortorget fills with its narrow stepped-gable merchant
  houses, one per level, and finally its well; the shipyard planks its hull and raises a
  treadwheel crane; Central Station gets its glazed train shed, a locomotive and a clock
  turret; the metro station opens a painted cave hall; the electric ferry gets a terminal and
  a charging arm; the driverless metro runs on an elevated guideway; the data harbour, sea
  gate, kelp farm, Nobel station and spaceport all gain a real second level.
- **Landmarks that did not read as themselves were redrawn**: the Vasa (dark oak, two rows of
  red gun ports, the gilded stern, three masts), Skansen (a red cottage, Seglora church and a
  post mill), the ABBA museum (a marquee in lights and a mirror ball), the rock carving
  (a granite whaleback with the painted Tanum motifs), the climate lab, language lab, language
  archive and space school.
- **Fixes on the map**: buildings sat off-centre on their plots (art drawn from x = 0 was
  placed with its left edge at the centre) — each drawing is now measured and centred, and
  drawn a quarter larger; max-level stars and smoke sit on the real top of each drawing; the
  Avicii Arena was shaded on the top half instead of the bottom; the moored longship hung
  upside down with its sail under the hull; the walkways re-jittered on every hover; the tap
  ring stayed on screen once its fade ended.
- **The island is no longer empty.** Each era opens as a wooded island — pines, round trees,
  boulders, crystals in the stellar era — and every building gathers a town around itself as
  it levels up: tents and fields, cottages, gabled houses, gardens, blocks, pods and domes,
  one per level and one more at the top. They spring up with the upgrade.
- **The map shows what you can do now.** Every open plot carries a blueprint of its building;
  an affordable plot breathes and carries a gold "+", an affordable upgrade a green arrow, and
  a plot still out of reach a ring filling with coins. A chip counts the era's levels built.
- **Tap a building to build it on the map**: it previews its next level in place, and a panel
  under the map shows the perk now and next, the wallet against the price, "26 🪙 to go ·
  about 1 lesson", the Build/Upgrade button, and a straight link to the next lesson when
  coins are short.
- **There is always a next goal.** The home screen's city card names what you can build now,
  or the nearest building you are saving for, with a progress bar and the lessons left; the
  result screen does the same when nothing is affordable yet.

## 2026-10-08 — Courses open where you are, a leaner result and city, updates that wait for a quiz to end

- **The courses page scrolls to the first course with lessons still to pass**, instead of
  opening on the top of a list of finished ones.
- **"Share your result" is gone** from the result screen, together with the canvas share card
  behind it.
- **The city page no longer shows the active-bonuses panel**: each building card already names
  its perk, and the panel stays on the home screen.
- **Updates no longer wait for a cold start, and never interrupt a quiz.** The service worker
  now runs in `prompt` mode: a new version installs in the background and waits; once the
  learner is off the quiz, review or result screen, the page reloads into it. The installed app
  also checks for a new version every time it returns to the foreground, which Android resumes
  from the background rather than restarting.
- **The manifest has an explicit `id` (`/swedish/`)** and an English description, so the app
  installs on Android next to the other apps on `gray0072.github.io`. AGENTS.md gained the rules
  for sharing that origin: an app-name prefix on every storage key, database and cache.

## 2026-10-11 — The cloud save table is `swedish_saves`

- **The Supabase table is renamed from `saves` to `swedish_saves`.** The Supabase project is now
  shared with `tanks` and `world-aviation`, each with its own tables, so every table name starts
  with its app's prefix, like the storage keys on the shared origin. `supabase/schema.sql`
  renames the old table in place (rows and policies kept) and is safe to run again; it must run
  before this version is deployed.

## 2026-10-14 — "Can't listen now" in the quiz

- **A listening question has a "Can't listen now" button.** It turns listening off until the end
  of the run: the current and every remaining listening question are swapped for unused
  questions of other types from the lesson's pool, so the run keeps its length. If the pool has
  too few of them, the leftover listening questions are dropped and the pass threshold shrinks
  in proportion. A retry already spent on the skipped question is given back.

## 2026-11-20 — The streak survives cloud sync

- **The streak and its freezes now sync between devices.** Opening the app moves the local
  streak to today before the cloud save arrives, so a device idle for a few days showed up with
  "today, 1 day, no freezes", and the merge, which took the record with the newer date, wrote
  that over the real streak from the other device. The merge now plays the older record forward
  to the newer date and keeps the longer streak with its freezes (`src/store/streak.ts`).

## 2026-11-20 — Cloud sync never pushes without merging first

- **Every sync now pulls, merges and only then pushes.** Before, the app merged only on sign-in
  and page load and then pushed its local copy as is: with two devices open, each push wiped what
  the other had pushed, and after a failed first pull (offline) the next local change overwrote
  the cloud save with an unmerged copy. A failed pull now blocks the push and is retried in 30 s.
- **Syncs also run when the app is hidden with changes pending, when it returns to the
  foreground and when the network comes back**, so a quiz finished on the phone right before
  closing it reaches the laptop, and a phone app resumed from the background picks up what the
  laptop did.
- **The day starts after the first sync.** Streak, daily income and the achievement day counters
  used to move on the stale copy of an idle device before the cloud save arrived; the merge then
  lost the day's income and "days active" and counted false comebacks.
- **Purchases survive the merge.** The wallet keeps `coinsSpent`; earned coins and spent coins
  each merge with `max` and the balance is their difference. Merging the balance with `max` would
  undo every purchase now that every push merges with the cloud copy from before it.
- **Reset while signed in reaches every device.** It stamps `resetAt`, and the merge discards the
  side with the older stamp instead of merging the cleared progress back. The confirmation says
  so.
- **An older app version no longer deletes newer progress from the cloud.** Ids unknown to the
  running content are still pruned from the store, but the copy pushed back keeps them.

## 2026-12-11 — Small polish from a QA pass

- **Counts agree with their nouns in both languages.** A string now carries its plural forms
  (`{count|word|words}`, three forms in Russian) and `useT` picks one through `Intl.PluralRules`,
  so "1дней подряд", "2 слов ждут повторения", "1 free hints" and "1 more streak freezes" are
  gone, with a space between the number and the word. `tests/i18n.test.ts` checks that both
  locales keep the same keys and placeholders. In Russian the currency is `крона / кроны / крон`
  everywhere (it was a mix of `kr` and `крон`), and "Ales stenar" became «Камни Алес».
- **Language and titles in the markup.** `<html lang>` follows the interface language, Swedish
  words, examples, dialogue lines and gap prompts carry `lang="sv"`, the listen button's label is
  in the interface language ("Listen: …" instead of "Lyssna: …"), and every page sets its own
  `document.title` ("Page · Swedish").
- **Bigger tap targets on a phone**: the home links, "Back", the logo, the language switch, the
  Sound row (the whole row is a label), Quit in the quiz header, the 404 link and the listen
  buttons (a 44 px invisible hit area around the small circle) are at least 40–44 px tall.
- **Not-found states.** The 404 page has a heading; an unknown lesson, course, summary or
  dialogue shows what is missing with a link to its list, and an unknown address under
  `/reference` stays in the section.
- **Wording.** The settings heading "Study language" is "Interface & translations language";
  the quit dialog's body says what is lost instead of repeating its title; the reference article
  "How Swedish works" links to the dialogues tab instead of showing the file name `DIALOGUES.md`
  (a Markdown link that starts with `/` is a route of the app).
- **Layout.** The reference tabs no longer wrap at 390 px; the word bank's wide table keeps its
  first column in place and fades its right edge while more columns are hidden; the achievement
  toast is opaque and sits at the top so it does not cover the quiz buttons, the city hint or
  dialogue lines; the result screen's four buttons form a two-column grid; the disabled "Check"
  button is legible in the dark theme.
- Not done: the course names ("SFI kurs A (≈ pre-A1)") stay as they are — they are the official
  Swedish course names and the level schema has no subtitle field to carry a translation.

## 2026-12-11 — Navigation and data-loss guards

- **A quiz is not left by accident.** The router is now a data router (`createHashRouter`), and
  while a quiz is on screen the browser's Back, the header links and the Quit button all ask
  "Quit the quiz?" first (`useBlocker`); closing or reloading the tab asks through
  `beforeunload`. The study-language switcher is hidden during a quiz. Finishing the run does not
  ask.
- **A reload resumes the run.** The run in progress (its questions with shuffled choices, the
  answers, index, retries and hints left) is kept in `sessionStorage` under `swedish-quiz-run`
  and restored after a reload, instead of silently drawing a new question set over answers that
  were already written into the SRS deck. Cleared on finish and on quit; resuming never counts
  an answer twice. Logic in `src/quiz/runStorage.ts`, covered by `tests/quiz-run-storage.test.ts`.
- **Import asks, and keeps a way back.** Importing a progress file shows the current save and
  the file's side by side (XP, coins, topics passed, the file's export date — exports now carry an
  `exportedAt` stamp) before replacing anything, parks the current save under
  `swedish-app-backup` (one slot) and adds **Restore previous progress** to Settings. Signed in,
  an import stamps `resetAt` like "reset everywhere" so the cloud merge does not pull the older
  numbers back over it, and the dialog says that the cloud copy and the other devices are
  replaced. `tests/save-import.test.ts`.
- **Lesson page.** "Back" leads to the course page the lesson belongs to, not to the topic
  list, and "Take the test" is sticky at the foot of the screen so a 4 800 px lesson does not
  have to be scrolled through to reach it.
- **A dialogue is "read" when it is read.** Opening a reference dialogue no longer marks it read
  (and no longer pays the coins, seeds the key phrases or counts for the dialogue achievement):
  the last line of the Read mode has to stay in view for about a second, or the learner presses
  "Mark as read". Existing saves keep what they had.
- **Navigation.** Review (with a badge of due words, hidden at 0) and Stats join the header and
  the mobile bar, six items in all; the reference stays linked from Home and Topics because a
  seventh item does not fit 390 px next to Russian labels. The desktop row starts at 1024 px
  (below it the bar is used), since six Russian labels overflow a 640–1000 px header.
- **No streak until you study.** Opening the app no longer starts a streak day: a day counts when
  a lesson quiz or a review is finished, so a fresh learner sees no streak chip and the
  "In a row" and "Regular" achievements start at 0. The cloud merge is unchanged.
  `tests/streak-activity.test.ts`.
- Review pass on the above: a streak that lapsed with no freeze reads 0 on the chip and on Stats
  until the next finished quiz restarts it (the stored streak moves only then), and a quiz's
  streak bonus counts the day being finished; the sticky "Take the test" no longer blocks clicks
  on the content behind it; a failed import leaves the existing backup alone; the review badge
  is read out by screen readers.

## 2026-12-11 — Streak, freezes, daily income and achievement fixes

- **A freeze covers one missed day.** A single freeze used to rescue a streak after any gap
  (streak 20, ten missed days, one freeze: 21). Now N missed days take N freezes; with fewer the
  streak starts over at 1 and the freezes in stock are spent with it. The streak chip, the cloud
  merge and the "Ice guard" counter (now counting streaks a freeze actually saved) follow the
  same rule (`stepStreak` in `src/store/streak.ts`). A stored date from the future no longer
  resets the streak. `tests/streak-freezes.test.ts` covers gaps of 1, 2, 3 and 10 days with 0, 1,
  2 and 5 freezes.
- **Freezes are no longer silent.** Finishing a quiz or review that used freezes, lost a streak
  of 2+ days or earned a freeze shows a toast (the achievement toast, with plural forms in
  English and Russian), and the freeze count in the wallet bar has an info button and tooltip
  explaining what a freeze is and the storage cap.
- **Daily income says what was really paid.** The day is stamped only when the payout is above 0,
  so a building built after the app was opened pays the same day (once), and the wallet bar shows
  the recorded amount (`dailyIncomePaid`) instead of today's perk total — never "collected"
  without coins. Old saves show no "collected" line until the next payout. The cloud merge
  carries the amount with the later date. `tests/gamification-fixes.test.ts`.
- **Marathon counts different lessons.** Passing one lesson three times no longer earns it:
  `bestDay` counts distinct lessons with a paid pass in a day (`day.ids`; a day saved by the old
  version restarts, an already stored best stays). The description now says "different".
- **The listener counts listening.** Speech triggered by answering (a picked option, a word
  token, a match pair) is no longer a listen, nor is a listening question playing on its own;
  only play buttons and the dialogue player count (`listenSwedish`). The description now says
  "Press a listen button". Medals already earned stay.
- **A wrong answer has a sound.** One soft, low, level note (`playIncorrect`) in lesson quizzes
  and reviews, at half the level of the correct chime and silent when sound is off; SPEC §11.7
  no longer says there is none.

## 2026-12-11 — Result, city, stats and review screens say what they mean

- **The result screen after a failed run.** A neutral icon instead of the confetti one, the pass
  mark ("Need 7/10 to pass", from the run's real threshold, scaled when listening was skipped),
  "Try again" as the primary button ("Next lesson" is primary only after a pass), and for a lesson
  already passed a "Practice run — your best is 8/10" instead of "Not passed yet". A zero or
  reduced reward always says why: failed, repeat pass (30% XP) or the daily limit of paid passes.
- **A reward you can check.** `computeRewardBreakdown` (`src/quiz/engine.ts`) returns the parts of
  the formula and `RewardResult` carries them (plus `passScore`, `alreadyPassedBefore`, `capped`).
  A collapsible "How was this calculated?" lists base XP, score, repeat, perfect run, city perks,
  streak, the coin rate and coin perks, and a total that includes the coins the run's achievements
  paid — the headline coins now match what finishing the run adds to the wallet. A score ending in .5 is explained (retry or
  near-miss = half a point). A finished review shows its total the same way.
- **One list of achievements.** `claimPendingAchievements` repeats until nothing new qualifies
  (the coins of one tier could unlock another, which then arrived as a toast over the result),
  and a medal that climbed twice returns once. The list on the result and review screens opens
  with the count and coins ("3 new achievements · +30 🪙"), toasts wait from the moment it mounts,
  and the ceremony's counter ("Achievement 1 of 3") moved above the medal.
- **Several affordable buildings.** "You can now build: «Hut», «Campfire», «Rock carving» and 1
  more →" instead of naming only the first.
- **Home city card is about one era.** The card shows the current era (or the earliest unfinished
  one when it is complete) with that era's "7/8 levels built", and "Ready to build" / "Next for
  your city" now come from the same era (`pickDisplayEra`).
- **Locked and disabled states in the city.** A locked era shows "3,900 XP to go (4,100 / 8,000)",
  a progress bar and "about N lessons"; its building previews are dashed with a "Locked" badge
  rather than dimmed. A disabled Build / Upgrade says "Need 32 more 🪙" in text and is linked to it
  with `aria-describedby`; the "requires" line is no longer low-contrast. SPEC §8.2 no longer
  claims a second unlock condition (buildings in the previous era): the code never had one, and
  the era opens on XP alone.
- **Stats and Review.** Stats adds words seen, accuracy, total XP, coins earned and the next review
  time, and a caption defines "learned" (answered correctly twice in a row, box 2; `LEARNED_BOX`).
  A review with nothing due says "All caught up. Next review in 5 h" like Home; only a deck with
  nothing in it says to finish a lesson, and Home no longer tells a new learner they are "all
  caught up". `tests/result-reward-breakdown.test.ts`, `tests/review-stats.test.ts`,
  `tests/city-progress.test.ts`.
- **Numbers follow the interface language.** `formatNumber` printed Russian spacing ("1 000") in
  English too; it now uses "1,000" in English and "1 000" in Russian. The "Known mismatch" about
  the era's second unlock condition is gone from `TODO.md` with the SPEC change. A result state
  saved by an older build (no `breakdown`) returns to the lesson instead of crashing, and the
  chained-unlock test now sets up a coin tier that only the first round's coins can reach.

## 2026-12-11 — Quiz grading and typing, matching, option sets and spacing

- **"Almost" is for typos, not other words.** The one-edit tolerance no longer forgives han/hon,
  den/det, mig/dig, där/här, tre/tro, bar/bär or `äpplen` for `äpplena`: a one-word answer needs
  5+ letters (a missing å ä ö from 3), the target is never a closed-class word, and a typed word that
  is itself a word of the course (`registerLexicon`, filled by the loader, plus a list of common
  short words) is a different word, not a misspelling. Swapped neighbouring letters count as one
  slip. Longer answers are judged on the one word that differs. A missing å ä ö is forgiven in
  every word (`smorgas`, `Jag ar fran Ryssland`, `tva`) unless the typed form is itself a word
  (`har`, `var`); a space added or dropped (`till baka`, `i morgon`) is a slip; a closed-class target
  takes a typo into a non-word from 5 letters (`eftersm`). `tests/grading.test.ts` (the old
  `hej`/`hejj` case now uses a longer word: short words are strict by design).
- **The feedback names the fix.** "Almost" shows "Correct spelling: kväll" and, for a missing
  diacritic, "Don't forget å, ä, ö." (`AlmostNote`, also in Review). Typing questions get an
  on-screen å ä ö row with a shift key for capitals that inserts at the caret and keeps the input
  focused. The example under the input is 14 px at body-text contrast.
- **Typographic punctuation.** Curly quotes, « », — – dashes, "…" and every other Unicode
  punctuation are dropped like ASCII ones in typed answers; order tokens are compared with the same
  folding, case-insensitively.
- **Match can be corrected.** Tapping a paired word or translation undoes the pair; paired buttons
  carry a number; the result is still computed on Check (`quiz/matchState.ts`).
- **Digits pick options.** `1`–`N` select an option in multiple-choice and listening questions
  (ignored while typing); Enter still checks and continues.
- **Header.** The second-chance badge reads "Second chance" with an explanatory tooltip and
  screen-reader text and becomes "Second chance used" when spent. A sound toggle sits beside Quit
  (44 px) and flips the Settings sound switch.
- **Explanations.** The question's `explanation` shows after the first wrong answer as well as on
  the final reveal, with "You can try again for half credit."
- **Order pool.** The sentence-initial token is shown in lower case when it is the only capitalised
  token in the pool, so the capital no longer gives away the first word.
- **Runs stay varied.** A post-pass after the weighted draw allows at most two questions about one
  word (`Question.lemma`, set by every generator; listening and multiple-choice questions fall back
  to their audio / Swedish answer), never two in a row about one word or with the same wrong options,
  keeping the run length and SRS weights; "Can't listen now" replacements obey it too.
  `tests/selection.test.ts`.
- **Better option sets.** Generated multiple choice takes distractors of the same part of speech
  (then the same class, borrowing from other lessons of the level before mixing a noun with a verb),
  of similar length on the shown text, with seeded jitter so neighbours rotate. Synonyms are never
  offered together: items sharing a base gloss (brackets, "to" and plural "s" ignored; differing
  bracketed notes keep forms apart), or listed in the new optional vocab `synonyms` field
  (SPEC §5.4). Mixed-class option sets in generated listening / native-to-Swedish questions fell
  from 1,819 to 199 of 8,714. Loading content takes roughly 0.1 s longer.
- **Long right answers are reported.** `npm run validate` warns (never fails) about handwritten
  `mc` questions whose right option is more than 40% longer than every other: 265 of 1,081, in 171
  lessons; `VALIDATE_VERBOSE=1` lists them. Content is not edited yet.

## 2026-12-11 — Content QA: quiz glosses, synonym options, word bank, lesson scope, topic questions

- **Answers no longer leak through glosses.** New optional vocab field `quizGloss` (`{ ru?, en? }`):
  the short translation a quiz shows. Without it, generators show the translation with its
  explanatory notes cut away (brackets that explain or repeat the item's own Swedish, anything after
  `=` / "e.g." / "напр."; `src/content/gloss.ts`), so "half past eight = 8:30 (literally "half nine" —
  halv always means …)" is now "half past eight" in every prompt and option, including the typed-answer
  prompt. `npm run validate` fails when a translation repeats the item's own Swedish (`sv`, a word of
  it, any form) in brackets or after `=` / "e.g." without a `quizGloss` in that language: it found
  21 items (36 language entries) in 12 lessons from `sfi-a` to `sva-grund-4` — all of `sfi-a/clock`
  (10), `sfi-a/alphabet`, `sfi-a/present-tense-basics`, `sfi-c/health`,
  `sfi-c/prepositions-place-direction`, `sfi-d/conditional-om-sa`, `sfi-d/digital-services`,
  `sva-grund-1/main-clause-word-order`, `sva-grund-3/comparative-constructions`,
  `sva-grund-3/extended-conditionals`, `sva-grund-4/conditional-periods-full`,
  `sva-grund-4/sva1-requirements` — and all now carry a `quizGloss` (28 written; the nine letters of
  the alphabet get a sound hint, so "What does "Å" mean?" offers "sounds like 'o' in 'more'" next to
  other short hints). The tables still show the full explanation. `tests/gloss.test.ts`.
- **Synonym options.** The quiz-facing glosses feed the synonym detection; options that read the same
  are never offered together; `synonyms` links now hold course-wide and both ways. Links added:
  "Vad är klockan?" / "Hur mycket är klockan?", förlåt / ursäkta / ursäkta mig, tack / varsågod, the
  letters C / Q / Z. `npm run validate` fails — and `tests/option-checks.test.ts` fails over every
  lesson — when a question has a wrong option equal to the right one's text, or a synonym of it
  (generated: a shared base gloss or a link; handwritten: a link). None found in the course after the
  links.
- **`alfabete` → `alfabet`** (`ett alfabet / alfabetet / alfabet / alfabeten`, id `alfabet`).
- **Word bank verbs.** Verbs are grouped by infinitive: headwords are normalised (lower case, no
  punctuation), imperatives and finite forms are traced to their infinitive through the course's
  `forms`, forms of all entries are merged, and an entry that cannot be traced is dropped (18 of 986
  — bare passives, modals without an infinitive). 489 rows with "Lyssna!", "DRA", "bor", "kommer" … became 446, one per verb.
  `src/content/wordBank.ts`, `tests/word-bank.test.ts`.
- **Lesson scope.** `verb-form` is capped by level and by whether the lesson's own topic is a tense
  (SPEC §5.5, `src/content/lessonScope.ts`): course A asks none (present in the present-tense
  lesson), course B only the present (past in tense lessons), course C no supine outside tense
  lessons. The verb-form generator was dropped from `sfi-a/alphabet`, `clock` and `personal-info`;
  generated verb-form questions: `sfi-b` 299 → 113, `sfi-c` 62 → 50.
- **Questions that match the topic.** Generators gained `count` (a seeded cap — it was in the schema
  but ignored), `filter.exclude`, a new `adjective-form` generator, and the verb-form targets
  `passive` (new optional `forms.passive`, filled for `sva-grund-2/passive-voice`) and `imperative`.
  Configured, with plain-vocabulary questions cut to 3–4 per generator: `sfi-a/present-tense-basics`,
  `sfi-b/present-tense` (present), `sfi-b/preterite-frequent-verbs`, `sfi-c/preterite-four-groups`,
  `sfi-c/modal-verbs-preterite` (past), `sfi-c/supine-strong-verbs`, `sfi-c/perfect-har-supinum`
  (supine), `sfi-b/adjective-agreement`, `sva-grund-1/adjective-declension` (neuter, plural),
  `sfi-c/adjective-comparison`, `sva-grund-1/adjective-comparison` (comparative, superlative),
  `sva-grund-2/passive-voice` (passive), `sfi-d/imperative-four-groups` (imperative),
  `sva-grund-1/verb-groups`, `sva-grund-1/tense-overview`, `sfi-a/en-ett-basics` (articles),
  `sfi-a/plural-recognition` (plurals). `present-tense` was added to the tags of two lessons. Gaps
  are listed in `TODO.md`.
- **Handwritten multiple choice.** The "right option is much longer" warning went from 265 questions
  in 171 lessons to 0: every flagged `mc` (all of `sva-grund-1` to `4`, `sfi-d`, and the 25 in
  `sfi-a`–`sfi-c`) had its wrong options rewritten as plausible rules or near-miss forms of a similar
  length, and wordy right options shortened. The generated options of `sfi-d/relative-clauses` (and
  every lesson) already take same-part-of-speech neighbours; its handwritten pool still wants more
  questions (`TODO.md`).
- **Plumbing.** One `buildLessonPool` (`src/content/pool.ts`) builds a lesson's pool for the loader and
  for `npm run validate`, which now validates the pool a learner gets (course-wide synonym index and
  neighbouring words), and makes content loading about 0.1 s slower, not more.
- **Saves keep their progress across the rename.** `pruneUnknownIds` maps the old question ids of a
  renamed vocabulary item to the new ones (`RENAMED_VOCAB_IDS` in `src/store/pruneSave.ts`:
  `sfi-a/alphabet`, `alfabete` → `alfabet`) for items and last-run lists, and keeps the more recently
  seen entry when a cloud copy and a local save hold both ids. Add a line there whenever a vocabulary
  `id` of a released lesson changes.
- **Borrowed options take the case of their question.** A sign written in capitals ("TRYCK") that a
  generated listen or sv → native-to-Swedish question borrows from a neighbouring lesson is lower-cased
  next to ordinary words, and the other way round in a sign lesson.
- **Review pass.** Ambiguous or leaking handwritten questions found and fixed: `law-courts-basics`
  mc-3 (one court per prompt), four `sva-grund-4` questions that had two options (now three or four),
  a second right answer in `quotation-formatting` and `cohesion-reference`, a prompt that held its own
  answer in `verb-collocations-extended`, English-only options in `compound-words` and a gloss on only
  the right option in `insurance-home-travel`; "klocka" and "larmklocka" are linked as `synonyms`.
  Content load time measured in Chrome: about 0.6 s at the previous commit, 0.7 s now.

---

## 2026-12-11 — Match pairs and gap hints in the interface language

With the English interface the right-hand column of "Match the pairs" was Russian, and about 530 fill-in-the-blank
sentences carried a Russian hint inside the Swedish text (`Staden ___ jag bor är liten. (где)`); the 683 translated
options of handwritten multiple-choice questions were plain Russian strings. None of it could be solved in English.

- **Schema.** A match pair is `[left, right]`, each a plain string or a `{ ru, en }` object (`matchPairSchema`,
  `resolvePairNative`, `pairNativeKey` in `src/content/schema.ts`). Normally `["bil", { "ru": "машина", "en": "car" }]`;
  a pair that matches a description to a Swedish phrase has the object on the left. The old `[sv, "русский"]`
  tuple still parses, so partly migrated content and a run saved in `sessionStorage` before the change load and
  play (the Russian string is shown as it is). `order` tokens may be `{ ru, en }` too (one essay-structure
  question labels its tokens). Grading compares a pair's right side by its Russian text, so en/ett pairs stay
  interchangeable in both languages; the one-pair hint and the answer preview follow the interface language.
- **Gap hints.** `prompt.sv` is pure Swedish with `___`; the grammar or meaning hint moved to the existing
  `hint: { ru, en }` field, which is shown under the input (`Staden ___ jag bor är liten.` + "where";
  `___ ligger på bordet.` + "äpple, definite plural"). A gap that already had a hint keeps it; the extracted
  text is appended in brackets only where it adds something (when it merely repeated the hint, such as "стоит
  (стоит)", the old hint stays). Two hints with a stray ")" (`sva-grund-1/indefinite-pronouns`), 33 hints
  with an English gloss inside the Russian text (`очень / very`) and a gap whose question had been cut into
  the hint (`sva-grund-4/kallkritik-assessment`) were repaired on the way.
- **Validator.** `npm run validate` now fails on Cyrillic in Swedish-only fields (`prompt.sv`, `hint.sv`,
  answers, `audioText`, plain-string options and tokens, both sides of a pair when they are plain strings),
  on a pair side that is still a plain string, on any `ru` hint, option, token or pair without an `en`, and
  on two pair sides that read the same in English but differ in Russian, or the same in Russian but differ
  in English (`src/content/questionLanguage.ts`). It stays free of warnings.
- **Content migrated** (a one-off script kept outside the repo; Swedish and Russian text unchanged — only the
  hints were cut out of `sv`, checked by a before/after comparison of all 3 956 handwritten questions):
  1 723 pairs (`sfi-a` 188, `sfi-b` 221, `sfi-c` 207, `sfi-d` 200, `sva-grund-1` 216, `-2` 237, `-3` 229,
  `-4` 225) in 396 lessons, 531 gap hints (48, 68, 53, 48, 78, 60, 83, 93), 683 translated options (36, 8, 36,
  18, 54, 34, 114, 383), 51 pair left sides that were Russian descriptions, 4 order tokens. English was
  reused from the lesson's (or the course's) vocabulary `translations.en` / `quizGloss` where the Swedish and
  Russian texts match: 607 pairs and 29 options; the other 2 260 distinct texts were translated in four parallel
  batches (course folders) in the style of the vocabulary's English. Because English option lengths now count
  for the "longest right option" warning, 16 English options were reworded to keep it at zero.
- **English review.** Four reviewers each read a share of the new English (about 2 500 strings across all eight
  courses) against the Swedish and Russian text and fixed what was wrong: a few wrong glosses (`medan` as
  "bye", `bilaga` as "app", `remiss` as "direction"), ambiguous pair sides (`alltså`/`därför`), calques of
  Russian grammar words, "preterite" and "-s-passive" made uniform, and American spelling and vocabulary
  throughout the quiz files (labor, neighbor, organization, elevator, apartment, vacation, cell phone, period).
- **Tests.** `tests/question-language.test.ts`: both shapes parse and grade alike, the renderer shows the
  right column and the hint in English or Russian, a pre-change snapshot with old pairs loads and renders, and
  the validator catches Cyrillic in `sv` and a missing `en`. Smoke-tested in Chrome on `sfi-a/greetings`,
  `sfi-a/alphabet`, `sfi-b/present-tense` and `sva-grund-3/advanced-punctuation` in both interface languages.

## 2026-12-11 — Finishing the previous session: dictionary audio, city on a phone, content loose ends

- **Word forms speak.** In the word bank, every Swedish form (present, past, supine, imperative, the noun and
  adjective forms, the example) is a button that speaks it when pressed — as the play button beside an example
  phrase does. An absent form stays a silent dash.
- **City page on a phone.** The era strip no longer scrolls sideways: the eras wrap onto rows, so the word table
  is again the only horizontally scrolling element (SPEC §10) and the page no longer looks wider than the screen.
  The scroll-to-selected-era effect it needed is gone with it.
- **Dictionary translations.** A verb taught as an imperative (`Upprepa!`, `Lyssna!`) no longer heads its row with
  "Repeat!" / "Listen!": the new optional vocabulary field `lemmaGloss` carries the infinitive's translation for the
  word bank (`tests/word-bank.test.ts` fails on a verb row translated with `!`).
- **American spelling in the rest of the English text.** The `en` fields of every `vocab.json`, `lesson.json`,
  dialogue, history and tag file, and the English `theory.md` files, now use the same spelling as the quizzes
  (labor, neighbor, program, center, license, practice, summarize, organization; 227 strings and 94 theory files).
  Swedish words that look British (`organisation`) and the lesson slugs were left alone.
- **Weak options.** "Futurum exaktum" (`sfi-d`) became "Futurum", "dessutom" in `sfi-c/opinion-one-sentence` became
  "men", and the `sfi-c/waste-sorting` question about old furniture — whose answer, `återvinningsstationen`, was
  inaccurate (bulky waste goes to the `återvinningscentral`) — now asks where empty glass bottles and newspapers go.
- **Screenshots.** `npm run screenshots` now takes `quiz.png` too (a written multiple-choice question of a fresh
  `sfi-a/greetings` run), so none of the README shots is made by hand; the script starts Chrome muted and silences
  speech on the quiz page.
- **Still not checked:** sound itself (the new speech paths were exercised with `speechSynthesis` stubbed), the
  offline mode and the service worker, Google sign-in and cloud sync in a live browser (unit tests only). The
  course names "SFI kurs A–D" stay untranslated: they are the official Swedish names and the schema has no
  subtitle field.
