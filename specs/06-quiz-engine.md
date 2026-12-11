# 6. Quiz engine logic

> Part of the product spec — the table of contents is [SPEC.md](../SPEC.md).
> A Russian version lives in [06-quiz-engine_ru.md](06-quiz-engine_ru.md) and must be kept in sync.

## 6.1 Session creation

```
createSession(lessonId, opts) →
  pool = handwrittenItems ∪ generatedItems(vocab, generators)
  eligible = pool minus items shown in the immediately previous attempt
             (unless that would leave fewer than questionsPerRun items)
  weights:
     unseen item                     → 3.0
     answered wrong last time        → 2.5
     answered correct once           → 1.0
     answered correct 3+ times       → 0.4
     difficulty multiplier           → 0.9 / 1.0 / 1.15 for difficulty 1 / 2 / 3
  pick `questionsPerRun` items by weighted sampling without replacement
  shuffle choices inside each item using the session seed
```

- The **session seed** is `hash(lessonId + attemptNumber + Date)` and is stored with the
  session so a run can be replayed exactly (useful for bug reports and tests).
- The RNG is a deterministic `mulberry32` — no `Math.random()` in engine code, so tests are
  reproducible.
- A run stays varied: at most two questions about one word, never two in a row about one word or with the same wrong options.
- **One word does not take over a run.** After the weighted draw a post-pass (`spaceOut` and
  `capLemmaRepeats` in `quiz/selection.ts`) keeps a run varied without changing its length or the
  SRS weighting: at most two questions about the same word (`Question.lemma` — set by every
  generator; a handwritten listening question counts as its `audioText`, a handwritten
  multiple-choice question as its Swedish right answer), never two about the same word in a row
  ("ear → öra" then "öra → ear"), and never two in a row with the same set of wrong options. A
  third question about a word is swapped for another drawn with the same weights; neighbours that
  clash are reordered. When the pool leaves no alternative the run keeps what it has. "Can't listen
  now" replacements obey the same limit.

## 6.2 Running a session

State machine: `idle → question → feedback → (question | summary)`.

- Immediate feedback after each answer: correct/incorrect, correct answer, explanation, audio.
  The question's `explanation` (when the content has one) is shown right after the *first* wrong
  answer too, so the retry is an informed one, and always on the final reveal. A first wrong answer
  also says "You can try again for half credit."
- A **"one free retry"** rule: the first wrong answer in a run may be retried once for half
  credit. This is positive reinforcement, not punishment.
- **"Can't listen now"**: a listening question offers this button. It swaps the current and
  every remaining listening question in the run for unused non-listening questions from the
  pool, so the run keeps its length; if the pool runs out of them, the leftover listening
  questions are dropped and the pass threshold shrinks in proportion. It lasts until the run ends.
- Progress bar with the question counter ("Question 3/10"); keyboard-first: `1`–`N` picks the option with that number
  in multiple-choice and listening questions (the digits shown on the buttons; ignored while typing
  in an input, while a dialog is open, once the answer is checked, and for an option a hint crossed out), `Enter`
  checks / continues.
- **The second-chance badge says what it is.** The header chip reads "Second chance" (with "×2"
  when a perk grants more), has a tooltip and screen-reader text explaining the rule and the count
  left, and when the last one is spent it turns into a muted "Second chance used" instead of
  vanishing.
- **Sound.** A speaker button beside Quit in the quiz header flips the same setting as
  Settings → Sound (44 px target; its label says what a tap does).
- **Typing questions** (type-answer, gap) show a row of **å ä ö** buttons under the input, with a
  shift key for Å Ä Ö that releases after one letter. They insert at the caret and cancel
  `mousedown`, so the input keeps focus and the phone keyboard stays open. The example under the
  input is 14 px at body-text contrast.
- **Match** pairs can be corrected: tapping a paired word or its translation undoes that pair
  (paired buttons carry a number so the pairs can be told apart). Only a complete set of pairs is an
  answer; it is graded on Check, as before. The right-hand column follows the interface language
  (`[sv, { ru, en }]`, falling back to Russian when a pair has no English yet); grading compares the pairs
  by their Russian text, so an en/ett pair stays interchangeable in both languages. A gap's grammar hint
  is shown under the input in the interface language (`hint`), and the sentence itself stays pure Swedish
  (§5.5 of the content model).
- **Order** (build the sentence): the pool shows the sentence-initial token in lower case when it
  is the only capitalised token in the pool (a capital would give away which word goes first; a
  pool with a name keeps its capitals). Grading is case-insensitive.
- The learner can quit anytime; partial progress is saved but no XP is awarded below the
  pass threshold. Every way out of a run in progress asks first, with the same "Quit the quiz?"
  dialog: the Quit button, the header links, the browser's Back (a `useBlocker` in `QuizPage`),
  and closing or reloading the tab (`beforeunload`). Finishing the run is the one exit that
  does not ask. The study-language switcher is hidden while a quiz is on screen.
- **A reload resumes the run.** The run in progress — its questions with their shuffled
  choices, the answers given, the index, the retries and hints left, "can't listen now" and the
  hint shown — is kept in `sessionStorage` (`swedish-quiz-run`, one slot, `quiz/runStorage.ts`)
  after every step and comes back after a reload, so the question set does not change under
  answers that were already written to the SRS deck. The questions are stored rather than
  re-drawn from the seed because the draw weighs them by SRS stats, which each answer changes.
  The resume point is always a question boundary: an answered question is never asked (or
  counted) again; a wrong first try whose retry was offered comes back as that retry. A run whose
  last answer was already given finishes on load. The slot is cleared when the run finishes or
  is quit, and a run older than a day is ignored.

## 6.3 Scoring

```
correctPoints    = 10 per fully correct answer
partialPoints    = 5 for a retry-correct or partially-correct answer
score            = correct + 0.5 * retryCorrect        // out of questionsPerRun
passed           = score >= passScore                   // default 7 of 10

xpAwarded  = lesson.xp.base * (score / total)
           * firstPassMultiplier        // 1.0 first pass, 0.3 for repeats
           * perfectBonus               // 1.25 if score == total
           * cityPerkXpMultiplier       // from owned buildings, e.g. 1.10
           * streakMultiplier           // 1.0 + min(streakDays, 10) * 0.02  → max 1.2

coinsAwarded = round(xpAwarded * 0.5) * cityPerkCoinMultiplier
```

Every constant in the formulas above (`0.3`, `1.25`, `0.02`, `0.5`, the daily cap) is exported
from `REWARDS` in `src/city/economy.ts` — the same module that owns building prices and era
thresholds, because they are two halves of one curve (§8.3).

**The result screen shows its working.** `computeRewardBreakdown` (`src/quiz/engine.ts`) returns the
parts — base XP, score share, repeat ×0.3, perfect ×1.25, city XP perks, streak bonus, coins per XP,
city coin perks — and `RewardResult` carries them, together with the pass mark of this run
(`passScore`, scaled down when listening was skipped), `alreadyPassedBefore` and `capped`. A
collapsible "How was this calculated?" lists one line per factor (a factor that did nothing is
dimmed, not hidden) and ends in a total that includes the coins the run's achievements paid, so
finishing the run grows the wallet by exactly the figure on screen (an achievement an answer earned
mid-run was claimed and toasted at that moment, so it is not part of this total). A score ends in .5 when a retry or a near-miss
counted for half; the screen says so. A reward of zero or less is always explained: failed (the
pass mark is stated, "Need 7/10 to pass"), repeat pass (×0.3), or the daily limit of paid passes.
A failed run of an already-passed lesson is a "Practice run" with the learner's best score, never
"not passed". The primary button is "Try again" after a run that fell short and "Next lesson"
after a pass.

**Anti-grinding:** repeats of an already-passed lesson give 30% XP, and a per-lesson daily cap
of 2 rewarded runs applies. Unrewarded runs still update SRS history — practice is always
allowed, just not farmable.

## 6.4 Spaced repetition

Every question item the learner has seen enters a global review deck, scheduled with a
Leitner-box scheduler (boxes 0–5 → intervals 0, 1, 3, 7, 16, 35 days).

- Correct → move up one box. Wrong → back to box 0.
- **"Learned" means box 2 or higher** (`LEARNED_BOX` in `src/srs/scheduler.ts`): a word answered
  correctly twice in a row. One right answer (box 1) is "seen", not yet "learned"; Stats shows both
  and says so in a caption. "Mastered" is box 5.
- `/review` runs a mixed session of everything due today, across all lessons.
- Daily review completion grants a fixed coin bonus and protects the streak.
- The Home page shows "N items due today" as the primary call to action. With nothing due the
  Home card and the Review page say the same thing: "All caught up. Next review in 5 h" (or
  "tomorrow", "in 3 days" — `nextReviewOf` / `describeDueIn` in `src/srs/stats.ts`). Only when
  nothing is tracked at all (no quiz finished, nothing read) do they say to finish a lesson first.
  Finishing a review lists the achievements it unlocked, like a lesson does, and the total shown
  includes their coins.

## 6.5 Grading typed answers

`grade` (`quiz/grading.ts`) compares what was typed with every accepted spelling:

- **Normalisation.** Trim, case-fold, NFC-compose, and drop every punctuation or symbol character
  — ASCII and typographic alike (`” “ ’ « » — – …`, non-breaking spaces) — so `“Jag heter Anna”`
  and `Jag heter Anna.` are the same answer. å ä ö are letters and stay. Order tokens are compared
  the same way (typographic punctuation folded, case-insensitive), by text and not by index.
- **"Almost" (half credit)** is for slips of the finger, not for another word. It needs exactly one
  edit (a missing, extra or swapped letter) — or one of the two special cases below — and:
  - a one-word answer of at least 5 letters — shorter words have too many neighbours;
  - for a longer answer, the one word that differs is judged (`Jag heter Anne` is almost);
  - a closed-class target word (pronouns, articles, prepositions, conjunctions, numerals,
    auxiliaries — `CLOSED_CLASS` in `quiz/lexicon.ts`) takes a slip only from 5 letters and only
    into a non-word (`eftersm` for `eftersom`): han/hon, den/det, mig/dig, där/här, tre/tro are wrong;
  - the typed word is never a word the course knows: every `sv` and inflected form of the loaded
    vocabulary plus a list of common short words (`registerLexicon`, called by the loader). So
    bar/bär, här/har and `äpplen` for `äpplena` are wrong, not half right.
  - **Missing å ä ö** (typed on a keyboard without them) — however many in the answer — is
    forgiven: `smörgås` ← `smorgas`, `Jag ar fran Ryssland`. A one-word answer must be 3+ letters
    and the typed word must not be a known word (`tva` for `två` is almost, `var` for `vår` is not);
    in a longer answer the rest of the sentence settles which word was meant, so only a
    closed-class typed word is refused.
  - **A space added or dropped** (`till baka`, `i morgon`) is almost for an answer of 5+ letters.
- **Feedback.** An "almost" answer shows `Correct spelling: kväll`, and `Don't forget å, ä, ö.`
  when a missing diacritic was the only slip (`GradeResult.spelling`, `missingDiacritics`).

## 6.6 Option sets (generated multiple choice)

`pickDistractors` (`content/generators.ts`) builds the wrong options of a generated question:

- the same part of speech first (the lesson's words, then the other lessons of the same level),
  then the same broad class (noun / verb / modifier / function / numeral / phrase), and only when
  that is not enough a word of another kind — a noun is not offered next to a verb or a conjunction
  while an alternative exists;
- similar length to the right option, measured on what is shown (the translation for
  sv → native), with a small seeded jitter so the same neighbours are not offered every time (the
  pool stays deterministic per lesson);
- the translations shown are the item's `quizGloss`, or the translation without its explanatory notes
  (§5.4), so an option never carries "= 8:30" or the item's own Swedish; two options that read the same
  in a quiz are never offered together;
- never a homograph, and never a synonym of the answer or of another option: two vocabulary items
  are synonyms when they share a base gloss in a language (brackets dropped, "to" and a plural "s"
  ignored; two translations that each carry a *different* bracketed note are told apart, so
  "small (en-word)" and "small (ett-word)" are not synonyms), or when the author lists one in the
  other's `synonyms` field (§5.4).

For handwritten multiple choice, shuffling cannot hide "the longest option is correct".
`npm run validate` reports, as a non-failing warning, how many handwritten `mc` questions have a
right option more than 40% longer than every other (`VALIDATE_VERBOSE=1` lists them).
