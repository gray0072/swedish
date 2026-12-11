# 9. Routing (hash router)

> Part of the product spec — the table of contents is [SPEC.md](../SPEC.md).
> A Russian version lives in [09-routing_ru.md](09-routing_ru.md) and must be kept in sync.

| Path | Page |
|---|---|
| `/` | Home: due reviews, streak, continue-learning card, city snapshot |
| `/tracks` | Both tracks (SFI / SVA grundläggande) |
| `/tracks/:trackId/:levelId` | Lesson list for a level, with progress rings |
| `/lesson/:levelId/:slug` | Theory + vocabulary + "Take the test" |
| `/lesson/:levelId/:slug/quiz` | Quiz runner |
| `/lesson/:levelId/:slug/result` | Result + rewards + next step |
| `/review` | Global SRS session |
| `/city` | Stockholm map, shop, era timeline |
| `/reference/summaries` and `/reference/summaries/:slug` | Language summaries |
| `/reference/words` | Word bank — every vocabulary item, in all its forms |
| `/reference/dialogues` and `/reference/dialogues/:slug` | Everyday dialogues |
| `/stats` | Charts: words learned, accuracy, activity heatmap |
| `/settings` | Interface and translations language, theme, TTS, export/import, reset |
| `/404`, and any unknown address | Not found, with a link home (an unknown id under `/lesson`, `/tracks` or `/reference` is shown in place, with a link to its list) |

Notes:

- The router is a data router (`createHashRouter` + `RouterProvider`, `src/main.tsx`), because
  `useBlocker` needs one. `/lesson/:levelId/:slug/quiz` is guarded: every route change away
  from it asks "Quit the quiz?" first (§6.2 of the quiz engine); the run finishing is exempt.
- A lesson's "Back" goes to its course page, `/tracks/:trackId/:levelId`, not to `/tracks`.
  The lesson page's "Take the test" button is sticky at the foot of the screen, so the quiz is
  one tap away from anywhere in a long lesson.
- `/reference` redirects to `/reference/summaries`; an unknown address under it shows the not-found
  state inside the reference section, linking back to the summaries.
- The result page gets its reward through router state, not from the address: opening
  `/lesson/:levelId/:slug/result` directly, reloading it, or arriving with a state saved by an older
  build (one with no reward breakdown) sends the learner back to the lesson page.
