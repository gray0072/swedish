# 13. Local development

> Part of the product spec — the table of contents is [SPEC.md](../SPEC.md).
> A Russian version lives in [13-local-development_ru.md](13-local-development_ru.md) and must be kept in sync.

```bash
npm install
npm run dev          # http://localhost:5173/swedish/
npm run build        # type-check, then the production build → dist/
npm run preview      # serve the production build locally
npm run typecheck
npm run test         # Vitest (npm run test:watch to keep it running)
npm run validate     # check every content file against its schema and the authoring rules
npm run new:lesson   # interactive scaffolder
npm run screenshots  # regenerate the README screenshots from the running app (needs Chrome)
```

CI runs `npm run validate`, `npm run test` and `npm run build` on every push to `main`
(`deploy.yml`), and `npm run typecheck` as well on pull requests (`validate.yml`). `npm run validate`
is a separate command, not a part of `npm test` (`tests/content.test.ts` re-checks that every content
file parses). It **fails** (exit code 1) on:

- a schema error in any content file — among them a missing `ru` or `en` translation of a vocabulary
  item, `estimatedMinutes > 5` and more than 25 vocabulary items (the 5-minute rule);
- theory over 450 words (the target is ~400), and a broken `example` block (§5.3);
- a duplicate lesson or question id, a lesson id that does not match its folder, a tag with no label in
  `content/tags.json`;
- an `answer` index out of range, or a pool smaller than `questionsPerRun` — checked on the pool a
  learner really gets (handwritten + generated, §5.5);
- two options that look or sound the same, and a typed answer that the grader would mark wrong;
- **a translation that leaks its own Swedish** — in brackets or after `=` / "e.g." — without a short
  `quizGloss` in that language (§5.4);
- **a wrong option that equals the right one or is its synonym** (a shared base gloss, or a `synonyms`
  link), which makes the question ambiguous (§5.7);
- **the interface-language rules for questions** (`src/content/questionLanguage.ts`, §5.5): Cyrillic in
  a Swedish-only field (`prompt.sv`, answers, `audioText`, plain-string options and tokens), a match
  pair side that is still a plain string, any `ru` hint, option, token or pair without an `en`, and two
  pair sides that read the same in one language but differ in the other;
- a curriculum that lists a lesson id that does not exist, a prerequisite that does not exist, and the
  city, history, reference and dialogue files' own cross-checks (a building without a price, a history
  card unlocked by an unknown building, a dialogue key phrase that is not in its lines, …).

It only **warns** (never fails) about a handwritten `mc` question whose right option is more than 40%
longer than the longest wrong one (`VALIDATE_VERBOSE=1` lists them, §5.7) and a lesson with neither
theory nor vocabulary.

The dev-only content panel (`?dev=1`: every lesson with its pool size, generated question count and
validation warnings) is **not built**; `npm run validate` is the way to see all of this today.
