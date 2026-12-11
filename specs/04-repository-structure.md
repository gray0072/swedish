# 4. Repository structure

> Part of the product spec — the table of contents is [SPEC.md](../SPEC.md).
> A Russian version lives in [04-repository-structure_ru.md](04-repository-structure_ru.md) and must be kept in sync.

```
swedish/
├─ .github/
│  └─ workflows/
│     ├─ deploy.yml              # validate, test, build and deploy to GitHub Pages (push to main)
│     └─ validate.yml            # typecheck, content validation, tests, build (pull requests and main)
├─ public/
│  ├─ .nojekyll                  # required so /_assets is served by Pages
│  ├─ favicon.svg                # app icon: Stadshuset silhouette (see §11.4)
│  ├─ icon-192.png, icon-512.png # PNG renders of favicon.svg for the manifest
│  ├─ icon-maskable.svg          # maskable variant: full bleed, picture inside the safe circle
│  ├─ icon-maskable-192.png, -512.png # its PNG renders, purpose "maskable" (round Android icons)
│  ├─ apple-touch-icon.png       # 180 px, square corners (iOS rounds them)
│  ├─ og-image.png               # link preview of the deployed app (rendered from docs/og-image.html)
│  └─ manifest.webmanifest       # PWA
├─ content/                      # ── ALL LEARNING CONTENT LIVES HERE ──
│  ├─ tracks.json                # track + level definitions (SFI, SVA grundläggande)
│  ├─ tags.json                  # display label of every lesson tag, per interface language
│  ├─ achievements.json          # the 36 tiered achievements (see §8.6)
│  ├─ curricula/                 # ordered playlists of lesson ids, one per level
│  │  ├─ sfi-a.json
│  │  ├─ sfi-b.json
│  │  ├─ sfi-c.json
│  │  ├─ sfi-d.json
│  │  └─ sva-grund-1.json … sva-grund-4.json
│  ├─ lessons/
│  │  ├─ sfi-a/                  # folder name == level id == lesson id prefix
│  │  │  ├─ greetings/
│  │  │  │  ├─ lesson.json       # metadata
│  │  │  │  ├─ theory.md         # short theory, English (optional)
│  │  │  │  ├─ theory_ru.md      # its Russian translation (optional)
│  │  │  │  ├─ vocab.json        # word list (optional)
│  │  │  │  └─ questions.json    # handwritten pool + generator config
│  │  │  ├─ alphabet/
│  │  │  ├─ numbers-0-20/
│  │  │  └─ personal-info/
│  │  ├─ sfi-b/ … sfi-d/
│  │  └─ sva-grund-1/ … sva-grund-4/
│  ├─ reference/                 # language summaries — not lessons (see REFERENCE.md)
│  │  ├─ index.json              # slug → group + order for the article list
│  │  ├─ verb-groups.md          # English is canonical …
│  │  ├─ verb-groups_ru.md       # … the _ru file is its translation
│  │  ├─ word-order.md
│  │  └─ noun-genders.md
│  ├─ dialogues/                 # everyday scenes (see DIALOGUES.md) — no quiz, no XP
│  │  ├─ index.json              # slug → group + order for the dialogue list
│  │  ├─ laundry-room.json
│  │  ├─ cleaning-day.json
│  │  └─ developers-deadline.json
│  ├─ history/                   # history cards (see §12.4) — no quiz, unlocked by buildings
│  │  ├─ birka.json
│  │  ├─ runstenar.json
│  │  ├─ birger-jarl-1252.json
│  │  ├─ vasa-1628.json
│  │  └─ tunnelbanan.json
│  └─ city/
│     ├─ eras.json               # 10 eras of Stockholm (6 historical + 4 speculative)
│     └─ buildings.json          # buildings, perks, prerequisites, map positions
├─ src/
│  ├─ main.tsx                   # createHashRouter(routes) + the service-worker registration
│  ├─ routes.tsx                 # the route table (see §9)
│  ├─ content/                   # content loading & indexing layer
│  │  ├─ schema.ts               # Zod schemas + inferred TS types
│  │  ├─ loader.ts               # import.meta.glob → typed registry
│  │  ├─ registry.ts             # lookup helpers (byId, byLevel, byTrack, search)
│  │  ├─ pool.ts                 # a lesson's question pool (handwritten + generated), shared by the loader and `npm run validate`
│  │  ├─ generators.ts           # vocab → auto-generated quiz items (§5.5)
│  │  ├─ lessonScope.ts          # which verb forms a lesson may ask, by level (§5.5)
│  │  ├─ gloss.ts                # the short translation a quiz shows; `quizGloss`, leak check (§5.4)
│  │  ├─ optionChecks.ts         # synonym / duplicate options in one question (§5.7)
│  │  ├─ mcBias.ts               # "the right option is the longest" warning (§5.7)
│  │  ├─ questionLanguage.ts     # interface-language rules: no Cyrillic in Swedish fields, `en` beside every `ru` (§5.5)
│  │  ├─ swedishText.ts          # brackets in Swedish fields (§5.3)
│  │  ├─ exampleLine.ts          # the `example` block syntax of theory (§5.3)
│  │  ├─ forms.ts                # labels and order of noun / verb / adjective forms
│  │  ├─ wordBank.ts             # the reference word bank: verbs grouped by infinitive
│  │  ├─ tags.ts                 # lesson tag labels
│  │  ├─ referenceLinks.ts       # grammar lesson ↔ reference article links
│  │  ├─ historyQuestions.ts     # history-card vocabulary → quiz questions
│  │  └─ dialogueQuestions.ts    # dialogue key phrases → quiz questions
│  ├─ quiz/
│  │  ├─ engine.ts               # question selection, scoring, reward breakdown, session state machine
│  │  ├─ selection.ts            # weighted/SRS-aware picking from the pool, variety post-pass
│  │  ├─ grading.ts              # per-question-type answer checking, "almost" tolerance
│  │  ├─ lexicon.ts              # the words the grader knows, to tell a typo from another word
│  │  ├─ hints.ts                # what spending a hint token does to a question
│  │  ├─ orderTokens.ts          # order-question token display and comparison
│  │  ├─ matchState.ts           # match question pairing (tap a pair to undo it)
│  │  ├─ runStorage.ts           # the run in progress in `sessionStorage` (`swedish-quiz-run`), restored after a reload
│  │  └─ prng.ts                 # deterministic seeded RNG (mulberry32)
│  ├─ srs/
│  │  ├─ scheduler.ts            # Leitner/SM-2-lite review scheduling
│  │  └─ stats.ts                # words seen / learned, accuracy, next review time
│  ├─ city/
│  │  ├─ economy.ts              # ALL prices, level caps, era XP thresholds, reward rates
│  │  ├─ perks.ts                # perk totals from the owned buildings
│  │  └─ progress.ts             # which era the city page and the home card show
│  ├─ achievements/              # metrics, event counters and descriptions of the tiered achievements
│  ├─ store/
│  │  ├─ appStore.ts             # the Zustand store, persisted to `swedish-app`
│  │  ├─ progress.ts             # lessons completed, item history, streak activity
│  │  ├─ wallet.ts               # XP, coins, level
│  │  ├─ city.ts                 # owned buildings, current era, perks
│  │  ├─ settings.ts             # UI language, theme, TTS voice, sound
│  │  ├─ streak.ts               # `stepStreak`: a freeze covers one missed day
│  │  ├─ streakEvents.ts         # store → toasts channel for freeze / streak events
│  │  ├─ achievements.ts         # live status of every achievement
│  │  ├─ persist.ts              # versioned save schema + migrations + export/import; keys `swedish-app` and `swedish-app-backup` (the one-slot backup an import leaves)
│  │  ├─ pruneSave.ts            # drops ids of removed content, maps renamed vocabulary ids
│  │  └─ cloudSync.ts, cloudSyncStatus.ts, useCloudSync.ts, supabaseClient.ts   # optional Supabase sync (§7.1)
│  ├─ components/
│  │  ├─ layout/                 # AppShell (header, mobile bar), secondaryNav
│  │  ├─ lesson/                 # TheoryView, VocabTable, SwedishText, AudioButton, NextLessonCard
│  │  ├─ quiz/                   # QuizRunner, QuestionRenderer (one component per question type), AlmostNote, RewardBreakdown, SpecialChars (å ä ö row)
│  │  ├─ city/                   # CityMap, BuildingCard, MapBuildingPanel, HistoryCard; art/ (building illustrations, one file per era) and scene/ (the isometric scene)
│  │  └─ ui/                     # Dialog, ProgressBar, WalletBar, Fireworks, achievement medals / toasts, NextReviewText, ornaments (DalaHorse, KurbitsDivider)
│  ├─ pages/
│  │  ├─ HomePage.tsx
│  │  ├─ TracksPage.tsx
│  │  ├─ LevelPage.tsx
│  │  ├─ LessonPage.tsx
│  │  ├─ QuizPage.tsx
│  │  ├─ ResultPage.tsx
│  │  ├─ ReviewPage.tsx          # global SRS session across all lessons
│  │  ├─ CityPage.tsx
│  │  ├─ ReferenceLayout.tsx     # hub: summaries / word bank / dialogues tabs
│  │  ├─ ReferenceSummariesPage.tsx, ReferenceArticlePage.tsx, ReferenceWordsPage.tsx
│  │  ├─ ReferenceDialoguesPage.tsx, ReferenceDialoguePage.tsx
│  │  ├─ StatsPage.tsx
│  │  ├─ SettingsPage.tsx
│  │  └─ NotFoundPage.tsx
│  ├─ i18n/
│  │  ├─ index.ts                # `useT`, plural forms
│  │  └─ locales/{ru,en}.json
│  ├─ lib/
│  │  ├─ tts.ts                  # speechSynthesis wrapper with sv-SE voice selection
│  │  ├─ sound.ts                # feedback sounds synthesized with the Web Audio API
│  │  ├─ appUpdate.ts            # applies a new service-worker version when no quiz is on screen
│  │  ├─ useDocumentTitle.ts     # "Page · Swedish" tab title
│  │  └─ format.ts, shuffle.ts, deepEqual.ts, useCountUp.ts
│  └─ styles/index.css
├─ scripts/
│  ├─ validate-content.ts        # Zod-validate every content file and enforce the authoring rules; used in CI
│  ├─ new-lesson.ts              # scaffold a lesson folder from a template
│  └─ screenshots.ts             # regenerate the README screenshots from the running app
├─ tests/                        # Vitest, one file per module or rule (setup.ts is the jsdom setup)
│  ├─ quiz-engine.test.ts, selection.test.ts, grading.test.ts, generators.test.ts
│  ├─ order-tokens.test.ts, match-state.test.ts, quiz-run-storage.test.ts
│  ├─ gloss.test.ts, option-checks.test.ts, mc-bias.test.ts, question-language.test.ts
│  ├─ lesson-scope.test.ts, word-bank.test.ts, word-forms.test.ts, swedish-text.test.ts, example-line.test.ts
│  ├─ srs-scheduler.test.ts, review-stats.test.ts
│  ├─ economy.test.ts            # the price/XP curve stays in its designed band
│  ├─ perks.test.ts, city-progress.test.ts, city-*.test.ts (scene, art, decor, motion)
│  ├─ streak-freezes.test.ts, streak-activity.test.ts, gamification-fixes.test.ts, achievements.test.ts
│  ├─ result-reward-breakdown.test.ts
│  ├─ save-import.test.ts, prune-save.test.ts, cloud-sync-*.test.ts
│  ├─ history-questions.test.ts, dialogue-questions.test.ts, i18n.test.ts
│  └─ content.test.ts            # every content file parses against its schema
├─ supabase/
│  └─ schema.sql                 # the `swedish_saves` table + row-level security (optional cloud sync)
├─ docs/                         # README banner and screenshots, the page the link preview is rendered from
├─ specs/                        # every spec section and planning document (SPEC.md is its index)
├─ index.html
├─ vite.config.ts
├─ tailwind.config.ts
├─ tsconfig.json
├─ package.json
├─ SPEC.md
├─ SPEC_ru.md
└─ README.md
```

## One lesson, one level — with playlists on top

A lesson is a **content unit** that belongs to exactly one level: its folder name, its `id`
(`sfi-a/greetings`) and the single entry in its `levels` array all say the same thing.
`scripts/validate-content.ts` enforces that, so a lesson can never drift away from its folder.

A curriculum is an **ordered playlist referencing lesson ids** — `content/curricula/sfi-a.json`
sets the teaching order inside a level. A playlist may reference any lesson id, so a future
revision pack can pull lessons from several levels without duplicating content.

## Reference material is not a course

`content/reference/` and `content/dialogues/` hold the material that a ladder of five-minute
lessons cannot carry: summaries of a whole system (the verb groups, every noun declension, the
parts of speech), a generated word bank of every vocabulary item in the app in all its forms,
and everyday dialogues. None of it is scored, gated or tied to a level. The plan for both lives
in [REFERENCE.md](REFERENCE.md) and [DIALOGUES.md](DIALOGUES.md); the whole section is reached
through a single entry with three tabs, linked from Home and the topic list rather than given a slot in the header (six items already fill it), so it adds depth without adding chrome.
