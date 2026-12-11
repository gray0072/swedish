# TODO — what is still missing

A working checklist, not a history (unlike [CHANGELOG.md](CHANGELOG.md), which grows at
the end — this file is the opposite: cross out or delete an item once it is done, so the
list stays current and short). The per-lesson topic list lives separately, in
[CURRICULUM.md](specs/CURRICULUM.md).

## Content

- [x] **All 400 of the 400 lessons in `CURRICULUM.md` are now written.** Every level
  (SFI kurs A-D, SVA grund delkurs 1-4) holds its full 50 lessons — thematic first, the
  level's grammar after them, one lesson per point. SFI kurs D was the last level
  finished (its 47 remaining lessons, thematic and grammar alike).
- [x] **The reference section is built end to end, except dialogues.**
  `content/reference/` (renamed from `content/grammar/`), `index.json`, a loader that pairs
  each article with an optional `_ru` translation, and `/reference` with its three tabs
  (Summaries / Word bank / Dialogues) replacing the old `/grammar` nav item. All 20 articles
  from the REFERENCE.md plan are written, live, and now translated (20 `_ru.md` files). The
  word bank (`/reference/words`) is a real generated view — deduplicated, banded into groups
  of ~75 by curriculum order, with search — not a placeholder. Cross-links between grammar
  lessons and their articles (REFERENCE.md §6.4) are wired both ways.
- [x] **The vocab-schema and content-backfill gap is mostly closed.** `adjFormsSchema` exists
  in `src/content/schema.ts` (deliberately optional, not required — some real Swedish words
  cannot honestly take a form). A fleet of parallel agents backfilled noun/verb forms, verb
  groups and adjective forms across nearly all 400 lesson folders; a couple of hundred items
  are still open where two agents ran out of their rate-limit window — see REFERENCE.md §5.1
  for the exact remaining counts and which lesson folders still need a pass.
- [ ] **Grammar lessons still lean on plain-vocabulary questions.** The pool of a grammar lesson is
  its ~10 handwritten questions plus what its generators make from the vocabulary. Form generators
  exist for verb tenses (`verb-form`: present, past, supine, passive, imperative), adjective
  agreement and comparison (`adjective-form`), plurals and articles, and 17 lessons use them with the
  plain-vocabulary questions cut to a few (`count`; list in the 2026-12-11 CHANGELOG entry). The other
  morphology lessons — definite forms, pluperfect, present participle, conditionals and `vore`,
  reflexive / particle / deponent verbs, `liten`, double definiteness, nominalisation, the passive
  lessons other than `sva-grund-2/passive-voice` (their verbs carry no `forms.passive` yet) — still
  show "what does *X* mean?" next to a handful of handwritten questions. They need either authored
  questions about the topic or a generator (definite form, pluperfect, participles) and the matching
  `forms` data; `sfi-d/relative-clauses` and the other function-word lessons need more handwritten
  questions, not generators.
- [ ] Dialogues are not started, by request (out of scope for this pass) —
  `/reference/dialogues` is still a placeholder. Full plan in [DIALOGUES.md](specs/DIALOGUES.md).
- [ ] The "real text-lesson format" (a reading-passage field, comprehension question
  types, `LessonPage` UI — see `SPEC.md` §5) was never designed. Every SVA grund topic
  that would ideally use it (reading a short story and retelling it, a referat with a
  cited source, analysing a literary text, källkritik) shipped instead as an ordinary
  vocab/phrases lesson teaching the skill's vocabulary rather than embedding an actual
  text. This is a deliberate, repeated simplification across all 100 SVA grund topics,
  not a per-level gap anymore — worth revisiting as a real feature if the vocab/phrases
  version turns out to be too shallow in practice.
- [ ] None of the 246 lessons is grouped into a series (`part`/`series` from SPEC §5.2) —
  everything still fits the 5-minute limit on a single topic. If a broader topic shows
  up, split it into parts rather than trimming it.

## Features from the SPEC §18 ideas (not implemented yet)

- [ ] Daily challenge (5 mixed questions, one attempt a day, generous reward)
- [ ] Flashcard mode (flashcards without scoring, just flip through a lesson's vocabulary)
- [ ] "Word of the day" on the home page
- [ ] Sentence workshop (assembling sentences from known words, focused on V2)
- [ ] Listening dictation (TTS reads a sentence → the user types it)
- [ ] Pronunciation practice (Web Speech API *recognition* — most likely Chrome-only,
  degrade gracefully)
- [ ] "Museum of mistakes" — a page of the user's own recurring errors with one-tap drilling
- [ ] Separate Swedish culture cards (fika, lagom, jantelagen…) — partly covered today by
  `content/history/*.json`, but those focus on historical facts rather than on the
  cultural norms of everyday life
- [ ] Activity heatmap on `/stats` (in the spirit of GitHub contributions)
- [ ] Achievements as monuments on the city map (today they are just a list on `/stats`;
  SPEC §8.5 proposed showing them right on the `CityMap`)
- [ ] Seasonal skins driven by the calendar (Lucia on 13 December, midsommar,
  Kanelbullens dag on 4 October, Sweden's National Day on 6 June — styled per SPEC §12.7)
- [ ] Local leaderboard, "this week versus last week"
- [ ] Optional cloud sync (see SPEC §16, idea 15 — deliberately out of scope for v1, it
  breaks the "no backend" principle)

## Known SPEC ↔ code mismatches

- [ ] **The `multi` question type** is described in SPEC.md/SPEC_ru.md (§5.6 type table
  and §14 phase 6) but is not implemented: `questionSchema` in `src/content/schema.ts`
  only has `mc`, `type-answer`, `gap`, `order`, `match`, `listen`, `true-false`. Either
  implement it (multiple choice with partial credit) or strike it from the SPEC — right
  now the document promises something the code does not have.

## Polish / tech debt

- [ ] Proper 192×192 and 512×512 PNG icons for `manifest.webmanifest` — `favicon.svg` is
  reused today, which makes PWA installation fail some strict checks (on iOS, for example).
- [ ] Building illustrations — today they are flat, reused SVG icons per category
  (`src/components/city/icons.tsx`, 15 of them for 22 buildings) rather than a unique
  illustration per building as intended in SPEC §11.5. Good enough for the MVP, but
  different buildings of the same era look alike.
- [ ] The main JS chunk is still 254 KB (after per-page code splitting), and
  `TheoryView` (the markdown renderer) is another 159 KB — both could be split further
  if it becomes noticeable on slow networks. (The `registry` chunk that used to be
  2.3 MB and broke the PWA precache step is now split one-per-course via
  `vite.config.ts`'s `manualChunks` — see the CHANGELOG entry for 2026-09-06.)
- [ ] No unit tests for `src/components/**` (React Testing Library is installed but
  unused) — all current UI checking happens through manual Playwright e2e runs during a
  conversation, and none of it is saved anywhere as a reproducible test.
- [ ] `scripts/validate-content.ts` does not check the consistency of word forms
  (`nounForms`/`verbForms`) — a conjugation can be wrong and nobody will notice except an
  attentive reader. There is no dedicated verification of Swedish grammar correctness and
  none is planned (an open risk, see `CURRICULUM.md`: agents wrote forms only when they
  were confident, but there is no 100% guarantee).
- [ ] `package.json` carries two deployment paths — the GitHub Actions workflow (the main,
  automatic one) and `npm run deploy` via `gh-pages` (manual, added alongside at some
  point). Worth settling on one to avoid confusion.

## Not started at all

- [ ] Swedish as an interface language (deliberately postponed in SPEC §0 — not to be
  confused with Swedish as the language being studied, which already works fully).
