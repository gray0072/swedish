# 15. Content authoring workflow

> Part of the product spec — the table of contents is [SPEC.md](../SPEC.md).
> A Russian version lives in [15-content-authoring_ru.md](15-content-authoring_ru.md) and must be kept in sync.

1. `npm run new:lesson` → asks for level, slug, title, kind → creates the folder with
   templated `lesson.json`, `theory.md`, `theory_ru.md`, `vocab.json`, `questions.json`.
2. Fill in 15–25 vocabulary items (25 is the hard cap — see the 5-minute rule). Generators
   expand these into 100+ questions.
3. Add 10–20 handwritten questions for the things generators cannot produce (word order,
   idioms, culture, grammar traps). A grammar lesson lists the generator of its own topic
   (`verb-form` with `targets`, `adjective-form`, …) and caps the plain-vocabulary generators with
   `count` — see §5.5.
4. `npm run validate` → fix errors, read the warnings (§13).
5. Register the lesson id in the relevant curriculum files.
6. Commit. CI validates and deploys.

**Content quality rules:**

- Every Swedish noun should have `gender` and all four `forms`, every verb a `verbGroup` and all four
  principal forms. The schema does not require them — a word that cannot honestly take a form (a
  plural-only noun, a proper name, an invariant adjective) goes without one — but the word bank and the
  form generators read them.
- Every vocabulary item should have an `example` sentence — that is what actually teaches usage.
- Every vocabulary item must have **both** `ru` and `en` translations — the header toggle can
  switch at any moment, so a missing language is a visible hole, and validation rejects it.
- **A translation never repeats the item's own Swedish** in brackets or after `=` / "e.g." ("half past
  eight = 8:30 (literally "half nine" …)"): in a quiz that is the answer. Put the short form into
  `quizGloss` for that language — `npm run validate` fails without it (§5.4).
- **Options must not both be right.** Two vocabulary items that mean the same (`förlåt` / `ursäkta`)
  get a `synonyms` link; `npm run validate` fails when a question offers a wrong option equal to the
  right one or a synonym of it (§5.7).
- **Questions are solvable in both interface languages.** Swedish-only fields (`prompt.sv`, answers,
  `audioText`, plain-string options and tokens) hold pure Swedish with no Cyrillic; the hint of a gap goes
  into `hint: { ru, en }`, never into `prompt.sv`; a match pair's translation is `{ ru, en }`; every `ru`
  text has an `en` beside it (American spelling). `npm run validate` fails otherwise
  (`src/content/questionLanguage.ts`, §5.5).
- **A handwritten `mc` does not give itself away by length:** its right option is not more than 40%
  longer than the longest wrong one. `npm run validate` warns, without failing (§5.7).
- A lesson must fit in 5 minutes. If it doesn't, split it into parts rather than trimming
  the explanation.
- Explanations are written for the learner, not for the author: say *why*, not just *what*.
