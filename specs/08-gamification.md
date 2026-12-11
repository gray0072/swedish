# 8. Gamification — Building Stockholm

> Part of the product spec — the table of contents is [SPEC.md](../SPEC.md).
> A Russian version lives in [08-gamification_ru.md](08-gamification_ru.md) and must be kept in sync.

## 8.1 Currencies

- **XP** — never spent. Drives the learner level and unlocks eras. Pure progress metric.
- **Coins (kronor)** — spent on buildings. Earned from quizzes, reviews, streaks, achievements.
- **Streak** — consecutive active days. Grants an XP multiplier. A **streak freeze** (earned
  weekly, stored, max 2) auto-consumes on a missed day instead of resetting the streak.
  **A freeze covers exactly one missed day**: a gap of N missed days takes N freezes and the streak
  goes on; with fewer freezes than missed days the streak starts over at 1 and the freezes in
  stock are gone too (`stepStreak` in `src/store/streak.ts`; the cloud merge and the streak chip
  play the same rule). The weekly grant comes on every 7th consecutive day, while there is room to
  store it. The app **says so**: finishing a quiz or a review that used freezes, lost the streak
  (a streak of 2+ days) or earned a freeze shows a toast (the same toast as achievements), and the
  freeze count in the wallet bar carries an info button explaining what a freeze is.
  A day counts as active only when a lesson quiz or a review is **finished** — opening the app
  does not, so a learner who has done nothing has no streak, no "days active" and no progress on
  the streak achievements, and the streak chip stays hidden at 0. A streak that lapsed with too few freezes to cover every missed day reads 0 on
  the chip and Stats before the next finished quiz restarts it, and the quiz's streak bonus counts
  the day being finished.

## 8.2 Eras

The city advances through ten eras: **six historical, then four speculative**. An era unlocks
when the learner reaches its XP threshold — **XP only**: there is no second condition in the code
(an earlier draft also asked for a number of buildings in the previous era; it was never
implemented and has no number, so it is not part of the rules). A locked era says how far away it
is — "3,900 XP to go (4,100 / 8,000)", a progress bar and "about N lessons" — and lists its
buildings read-only with a "Locked" badge.

| # | Era id | Name | Unlock XP | ≈ lessons | Theme |
|---|---|---|---|---|---|
| 1 | `tribe` | Bosättningen (The Settlement) | 0 | 0 | Huts, campfire, first tools |
| 2 | `viking` | Vikingatiden (~800–1050) | 1 200 | 8 | Birka, longhouse, harbour, rune stone |
| 3 | `medieval` | Medeltiden (from 1252) | 3 800 | 25 | Gamla Stan, Storkyrkan, city wall, Riddarholmen |
| 4 | `empire` | Stormaktstiden (1600s) | 8 000 | 53 | Vasa shipyard, Royal Palace, Riddarhuset |
| 5 | `industrial` | Industrialismen (1800s) | 14 000 | 93 | Central Station, Skansen, Stadshuset |
| 6 | `modern` | Moderna Stockholm | 22 000 | 147 | T-bana, Avicii Arena, Vasa Museum, ABBA Museum |
| 7 | `green` | Gröna staden (2030s) | 32 000 | 213 | Wood City, electric ferries, urban farming |
| 8 | `connected` | Uppkopplade staden (2050s) | 44 000 | 293 | Data harbour, driverless metro, roof gardens |
| 9 | `floating` | Flytande staden (2100s) | 58 000 | 387 | Floating quarters, sea gate, kelp farms |
| 10 | `stellar` | Stjärnstaden (beyond) | 75 000 | — | Spaceport, aurora beacon, the Nobel station |

**The thresholds live in `src/city/economy.ts`, not in `eras.json`** — see §8.3. The "≈ lessons"
column is how many first passes it takes to get there at ~150 XP per lesson, and is the reason
the curve runs to 75 000 rather than the 45 000 of the original six-era design: the curriculum
plan is 400 lessons across 8 courses, and the eras have to span all of them. The last era sits
just past a single full pass, so it is reached by coming back, not by finishing the syllabus once.

Each era has a distinct visual palette and material language; the shoreline underneath never
changes. Historical anchors, era cards and accuracy rules for eras 1–6 are in §12.3 — those six
are real history, not fantasy set dressing. Eras 7–10 are the opposite case and are governed by
§12.8: they are labelled speculation everywhere they appear.

## 8.3 Buildings — `content/city/buildings.json` + `src/city/economy.ts`

A building is described in two places, deliberately. **Content says what it is; code says what
it costs.** Every price, level cap and XP threshold lives in one module, `src/city/economy.ts`,
so the whole curve can be retuned without editing content — and so the balance can be reasoned
about (and tested) as a single table instead of being scattered across 38 JSON objects.

```jsonc
// content/city/buildings.json — identity, perk, prerequisites, map position
{
  "buildings": [
    {
      "id": "campfire",
      "era": "tribe",
      "name": { "sv": "Lägerelden", "ru": "Костёр", "en": "Campfire" },
      "description": { "ru": "Место, где племя собирается и учит новые слова." },
      "requires": [],
      "perk": { "type": "xpMultiplier", "valuePerLevel": 0.03 },
      "position": { "x": 42, "y": 61 },  // % coordinates on the city map
      "flavour": { "sv": "Elden brinner. Vi lär oss tillsammans." }
    },
    {
      "id": "rune-stone",
      "era": "viking",
      "name": { "sv": "Runstenen", "ru": "Рунный камень", "en": "Rune stone" },
      "requires": ["longhouse"],
      "perk": { "type": "extraReviewSlots", "valuePerLevel": 8 },
      "position": { "x": 70, "y": 45 }
    }
  ]
}
```

```ts
// src/city/economy.ts — the entire economy, in one file
export const ERA_UNLOCK_XP: Record<string, number> = { tribe: 0, viking: 1_200, /* … */ };

export const BUILDING_PRICES: Record<string, BuildingPrice> = {
  campfire:     { coins: 55,  maxLevel: 3, costGrowth: 1.7 },  // level n = round(coins * growth^(n-1))
  'rune-stone': { coins: 300, maxLevel: 1, costGrowth: 1 },
};

export const REWARDS = { coinsPerXp: 0.5, repeatXpMultiplier: 0.3, /* … §6.3 */ };
```

The loader joins the two and the app consumes the merged shape, so `building.cost`/`maxLevel`
behave exactly as before. **An id present in one file and missing from the other is a content
error** — caught by `npm run validate` and by `tests/content.test.ts`, never silently treated
as a free building or an era nobody can unlock.

The curve `BUILDING_PRICES` is tuned against: the fully-upgraded city costs ~62 000 coins, which
is around 1.4× what a learner has earned by the time the last era opens. Each era costs more to
complete than the one before it, and no era can be maxed out the moment it unlocks.
`tests/economy.test.ts` asserts those properties so a retune cannot quietly break them.

## 8.4 Perk types

Two rules govern this list:

1. **A perk is a number, never content.** Unlocking a history card or a lesson pack is a
   *content* relationship — an `unlockedBy` field on the content itself (§12.4) — so an unlock
   can never point at content that does not exist. `unlockLessonPack` used to be a perk; it was
   removed, because nine buildings advertised a lock icon that opened nothing.
2. **Every perk changes a number the learner can see, and the table below names where.** A
   perk that is totalled and never spent is worse than no perk: the card makes a promise the
   game quietly ignores. `tests/perks.test.ts` fails if a perk stops moving its total.

| Perk | Effect | Consumed by |
|---|---|---|
| `xpMultiplier` | +N% XP from every quiz | `computeRewards()` |
| `coinMultiplier` | +N% coins from every quiz | `computeRewards()` |
| `dailyIncome` | +N kr on the first visit each day | `claimDailyIncome()`, called by `AppShell` |
| `extraReviewSlots` | +N cards in one review session | `ReviewPage` session cap |
| `reviewBonus` | +N kr for finishing a review session | `ReviewPage` payout |
| `streakFreeze` | +N freezes can be *stored* (the weekly grant stays at 1) | `applyStreak()` |
| `hintToken` | N free hints per quiz run | `QuizRunner` + `quiz/hints.ts` |
| `retryToken` | N extra second tries per run, at half credit | `QuizRunner` retry budget |

**Daily income is claimed only when it pays.** `claimDailyIncome()` stamps the day
(`dailyIncomeClaimedOn`) and records the coins actually paid (`dailyIncomePaid`) only when the
payout is above 0. With no income building nothing is stamped, so a building built later the same
day pays at once (`AppShell` re-runs the claim when the perk total changes), still once per day.
The wallet bar says "Daily income collected: +N kr" with the recorded amount — never today's perk
total, never without a payout — and "waiting" before the first payout of the day; a save from
before the amount was recorded shows neither.

**Hints never answer the question, they narrow it** (`src/quiz/hints.ts`): a multiple-choice
question loses half its distractors but never the last one; a typed answer reveals its first
third; word order reveals the first token; matching reveals one pair. True/false has no hint at
all — crossing out one of two options *is* the answer — so the button is hidden rather than
taking a token for nothing.

**Streak freezes raise the ceiling, not the rate.** Scaling the weekly grant with the perk
would hand a fully-built city five freezes a week and make the streak unloseable; raising only
the stored cap makes the perk a deeper safety net that still has to be earned a week at a time.

Perks are computed by a pure selector `getActivePerks(buildingLevels) → PerkTotals` in
`src/city/perks.ts`, so the quiz engine, the review page and the store all read the same totals
without reaching into the city store directly.

## 8.5 The learning ↔ city loop

The connection must be **explicit and visible**:

- The result screen shows: `+180 XP · +90 kr` — the coins include those the run's achievements
  paid, so finishing the run grows the wallet by exactly what is on screen (an achievement an answer earned
  mid-run was already paid and toasted then) — a collapsible "How was this calculated?"
  (§6.3) and, if a purchase is now affordable, "You can now build «Hut» →"; when several are, it
  names the first three ("You can now build: «Hut», «Campfire», «Rock carving» and 1 more →") and
  opens the city on the first. Every zero or reduced reward says why.
- Every building's card names the perk as a full sentence in learning terms — "+12 cards in one
  review session", not a bare "+12" — with the perk's icon beside it. One module,
  `components/city/PerkDisplay.tsx`, owns that wording, so a building card and the bonus panel
  can never disagree about what a perk does.
- **The home city card speaks about one era**: the learner's current era, or the earliest unfinished
  one when the current is complete (`pickDisplayEra`). Its name, its "7/8 levels built" and its
  "Ready to build" / "Next for your city" building all come from that era, never from another.
  A disabled Build / Upgrade button says what is missing ("Need 32 more 🪙") in text, not only by
  being greyed out.
- **The home screen shows two blocks**: current resources (XP, kronor, streak, stored freezes,
  today's daily income) and the city's active bonuses, each with an icon and a sentence. The
  city page shows the same resources but not the bonus total — there every building card
  already names its own perk, and the page leads with the map.
- **There is always a next goal, priced in lessons.** When nothing is affordable, the result
  screen, the home screen's city card and the map's panel all name the nearest building the
  learner is saving for, with the wallet against its price and "about N lessons" to go
  (`findSavingGoal` in `src/city/progress.ts`, `lessonsToEarn` and `TYPICAL_LESSON_COINS` in
  `src/city/economy.ts` — ~150 XP a lesson at `coinsPerXp`, a planning figure, not a promise).
  The panel's second button goes straight to the next lesson.
- **The map shows what is possible right now** (CITY_VISUALS_BUILDINGS.md §5): every open plot
  carries its building's blueprint, affordable plots and upgrades carry a bobbing badge, and
  a plot still being saved for carries a ring filling with coins. A chip on the map counts the
  era's levels built. Tapping a building previews its next level in place and opens its panel,
  with the Build button, under the map.
- **An upgrade changes the island**, not only the building: each level adds a house, field
  or garden around it, and the maximum level one more (CITY_VISUALS_SCENE.md §4a).
- Buildings gate *bonus* content only — never core curriculum. Progress in the language must
  never be blocked by the game.
- Achievements bridge both — see §8.6.

## 8.6 Achievements — `content/achievements.json`

36 achievements in five groups — words, lessons, habits, city and history, secrets — with
118 tiers between them. An achievement is one **metric** plus a list of ascending
**thresholds**; one threshold is a plain one-off, several are tiers. Tiers are coloured
copper, silver, gold, aurora, amethyst and star (palette tokens only), shown as a medal whose
ring fills towards the next tier, and a medal with every tier done gets a rosette.

**What is computed and what is stored.** A metric the save already answers is derived live
(`src/achievements/metrics.ts`): words learned and mastered, words once missed and now
learned, correct answers, lessons passed / flawless / grammar, courses finished, the share
of the curriculum, longest streak, XP, eras, coins held and spent, buildings built and
maxed, history cards and dialogues read. Only facts nothing else records are stored, as
event counters in `save.achievements` (`src/achievements/events.ts`): active days, review
sessions, best run of correct answers, most distinct lessons in one day, comebacks after a week,
streak freezes that saved a streak, lessons passed after an earlier fail, "lagom" passes on the exact pass
mark, sessions at night / early morning / fika time / on weekends, Swedish holidays studied
on (nyårsdagen, våffeldagen, valborg, nationaldagen, midsommarafton, kanelbullens dag, Lucia,
julafton), and audio plays. The **highest tier reached** is stored too, and never lowered:
a broken streak or spent coins do not take a medal back, and each tier pays exactly once.

**Two counters are deliberately narrow.** *Marathon* (`bestDay`) counts **distinct** lessons passed
with a paid run on one day (`day.ids` in the save) — passing the same lesson three times is not a
marathon, and the third run does not even pay. *The listener* (`audioPlays`) counts presses of a
listen / play button (`listenSwedish`, the dialogue player), never the speech that answering
triggers (a picked option, a word token, a match pair — `speakSwedish`) and never a listening
question playing by itself when it appears; clicking through a run cannot earn it.

**Rewards.** A tier pays one-time coins by its rank — 10, 25, 50, 100, 200, 300
(`ACHIEVEMENT_TIER_COINS` in `src/city/economy.ts`), ~6 300 coins for all 118 tiers, about a
tenth of the fully built city. `AchievementToasts` in the app shell claims every freshly
reached tier as soon as the save qualifies and announces it with a toast and a bell sound;
more than three at once (an old save meeting the feature) collapse into one summary. The toast
is opaque and sits at the top of the screen, so it never covers the bottom controls (Check, Next,
the city hint, dialogue lines).

**The end of a lesson or a review** claims its own unlocks synchronously, before the result screen
opens, and celebrates them there instead of as toasts (`AchievementReveal`). The claim repeats
until nothing new qualifies — the coins a tier pays can qualify another ("coins held") — and a
medal that climbed twice comes back once, so every unlock of the run is in one list and none turns
up later as a toast. Toasts also wait from the moment the screen opens, not only while the
ceremony is on. The list says the total up front ("3 new achievements · +30 coins"), and the
ceremony's counter ("Achievement 1 of 3") sits above the medal: 1.3 s after the result
appears, a full-screen ceremony per unlock — the medal spins in over turning rays in its tier
colour, sparks fly off, the new tier pips fill, the coins and the next level's goal follow —
with Continue (or Enter) moving to the next one. The result card then keeps a row "Earned in
this lesson", and tapping a medal replays its ceremony. Toasts wait while a ceremony is open.
All motion stops under `prefers-reduced-motion`.

**Secrets** show as "???" until their first tier is reached. Descriptions use `{n}` for the
threshold and `{n|one|other}` (Russian `{n|one|few|many}`) for its plural.
