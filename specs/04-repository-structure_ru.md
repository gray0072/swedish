# 4. Структура репозитория

> Часть технического задания — оглавление в [SPEC_ru.md](../SPEC_ru.md).
> Английская версия — [04-repository-structure.md](04-repository-structure.md), обе должны оставаться синхронными.

```
swedish/
├─ .github/
│  └─ workflows/
│     ├─ deploy.yml              # валидация, тесты, сборка и деплой на GitHub Pages (push в main)
│     └─ validate.yml            # typecheck, валидация контента, тесты, сборка (pull request и main)
├─ public/
│  ├─ .nojekyll                  # чтобы Pages отдавал папки, начинающиеся с _
│  ├─ favicon.svg                # иконка приложения: силуэт Стадсхюсет (§11.4)
│  ├─ icon-192.png, icon-512.png # PNG-рендеры favicon.svg для манифеста
│  ├─ icon-maskable.svg          # maskable-вариант: фон до краёв, рисунок внутри безопасного круга
│  ├─ icon-maskable-192.png, -512.png # его PNG-рендеры, purpose "maskable" (круглые иконки Android)
│  ├─ apple-touch-icon.png       # 180 px, без скруглений (iOS скругляет сам)
│  ├─ og-image.png               # превью ссылки на задеплоенное приложение (рендерится из docs/og-image.html)
│  └─ manifest.webmanifest       # PWA
├─ content/                      # ── ВЕСЬ УЧЕБНЫЙ КОНТЕНТ ЗДЕСЬ ──
│  ├─ tracks.json                # определения треков и уровней (SFI, SVA grundläggande)
│  ├─ tags.json                  # подпись каждого тега урока на каждом языке интерфейса
│  ├─ achievements.json          # 36 достижений со ступенями (см. §8.6)
│  ├─ curricula/                 # упорядоченные плейлисты из id уроков, по одному на уровень
│  │  ├─ sfi-a.json
│  │  ├─ sfi-b.json
│  │  ├─ sfi-c.json
│  │  ├─ sfi-d.json
│  │  └─ sva-grund-1.json … sva-grund-4.json
│  ├─ lessons/
│  │  ├─ sfi-a/                  # имя папки == id уровня == префикс id урока
│  │  │  ├─ greetings/
│  │  │  │  ├─ lesson.json       # метаданные
│  │  │  │  ├─ theory.md         # короткая теория на английском (необязательно)
│  │  │  │  ├─ theory_ru.md      # её русский перевод (необязательно)
│  │  │  │  ├─ vocab.json        # список слов (необязательно)
│  │  │  │  └─ questions.json    # ручной пул + конфиг генераторов
│  │  │  ├─ alphabet/
│  │  │  ├─ numbers-0-20/
│  │  │  └─ personal-info/
│  │  ├─ sfi-b/ … sfi-d/
│  │  └─ sva-grund-1/ … sva-grund-4/
│  ├─ reference/                 # обзорные статьи о языке — не уроки (см. REFERENCE_ru.md)
│  │  ├─ index.json              # slug → группа и порядок в списке статей
│  │  ├─ verb-groups.md          # английский — канонический …
│  │  ├─ verb-groups_ru.md       # … файл _ru рядом с ним — перевод
│  │  ├─ word-order.md
│  │  └─ noun-genders.md
│  ├─ dialogues/                 # бытовые сценки (см. DIALOGUES_ru.md) — без теста и без XP
│  │  ├─ index.json              # slug → группа и порядок в списке диалогов
│  │  ├─ laundry-room.json
│  │  ├─ cleaning-day.json
│  │  └─ developers-deadline.json
│  ├─ history/                   # исторические карточки (см. §12.4) — без теста, открываются зданиями
│  │  ├─ birka.json
│  │  ├─ runstenar.json
│  │  ├─ birger-jarl-1252.json
│  │  ├─ vasa-1628.json
│  │  └─ tunnelbanan.json
│  └─ city/
│     ├─ eras.json               # 10 эпох Стокгольма (6 исторических + 4 гипотетические)
│     └─ buildings.json          # здания, бонусы, зависимости, позиции на карте
├─ src/
│  ├─ main.tsx                   # createHashRouter(routes) + регистрация service worker
│  ├─ routes.tsx                 # таблица маршрутов (см. §9)
│  ├─ content/                   # слой загрузки и индексации контента
│  │  ├─ schema.ts               # Zod-схемы + выведенные TS-типы
│  │  ├─ loader.ts               # import.meta.glob → типизированный реестр
│  │  ├─ registry.ts             # хелперы поиска (byId, byLevel, byTrack, search)
│  │  ├─ pool.ts                 # пул вопросов урока (ручные + сгенерированные), общий для загрузчика и `npm run validate`
│  │  ├─ generators.ts           # словарь → автогенерация вопросов (§5.5)
│  │  ├─ lessonScope.ts          # какие формы глагола может спрашивать урок, по уровню (§5.5)
│  │  ├─ gloss.ts                # короткий перевод, который показывает тест; `quizGloss`, проверка утечек (§5.4)
│  │  ├─ optionChecks.ts         # синонимы / дубли среди вариантов одного вопроса (§5.7)
│  │  ├─ mcBias.ts               # предупреждение «правильный вариант самый длинный» (§5.7)
│  │  ├─ questionLanguage.ts     # правила языка интерфейса: без кириллицы в шведских полях, `en` рядом с каждым `ru` (§5.5)
│  │  ├─ swedishText.ts          # скобки в шведских полях (§5.3)
│  │  ├─ exampleLine.ts          # синтаксис блока `example` в теории (§5.3)
│  │  ├─ forms.ts                # подписи и порядок форм существительных / глаголов / прилагательных
│  │  ├─ wordBank.ts             # банк слов справочника: глаголы сгруппированы по инфинитиву
│  │  ├─ tags.ts                 # подписи тегов уроков
│  │  ├─ referenceLinks.ts       # связи «грамматический урок ↔ статья справочника»
│  │  ├─ historyQuestions.ts     # лексика исторических карточек → вопросы теста
│  │  └─ dialogueQuestions.ts    # ключевые фразы диалогов → вопросы теста
│  ├─ quiz/
│  │  ├─ engine.ts               # выбор вопросов, подсчёт очков, разбор награды, машина состояний сессии
│  │  ├─ selection.ts            # взвешенная выборка из пула с учётом SRS, проход на разнообразие
│  │  ├─ grading.ts              # проверка ответа для каждого типа вопроса, допуск «почти»
│  │  ├─ lexicon.ts              # слова, которые знает проверяющий, чтобы отличить опечатку от другого слова
│  │  ├─ hints.ts                # что делает с вопросом потраченный жетон подсказки
│  │  ├─ orderTokens.ts          # показ и сравнение токенов вопроса `order`
│  │  ├─ matchState.ts           # сопоставление пар в вопросе `match` (тап по паре отменяет её)
│  │  ├─ runStorage.ts           # идущий тест в `sessionStorage` (`swedish-quiz-run`), восстанавливается после перезагрузки
│  │  └─ prng.ts                 # детерминированный ГПСЧ с сидом (mulberry32)
│  ├─ srs/
│  │  ├─ scheduler.ts            # планировщик повторений (Лейтнер / упрощённый SM-2)
│  │  └─ stats.ts                # увиденные / выученные слова, точность, время следующего повторения
│  ├─ city/
│  │  ├─ economy.ts              # ВСЕ цены, потолки уровней, пороги XP эпох, ставки наград
│  │  ├─ perks.ts                # итоги бонусов по купленным зданиям
│  │  └─ progress.ts             # какую эпоху показывают страница города и карточка на главной
│  ├─ achievements/              # метрики, счётчики событий и описания достижений со ступенями
│  ├─ store/
│  │  ├─ appStore.ts             # хранилище Zustand, персистится в `swedish-app`
│  │  ├─ progress.ts             # пройденные уроки, история вопросов, активность серии
│  │  ├─ wallet.ts               # XP, монеты, уровень
│  │  ├─ city.ts                 # купленные здания, текущая эпоха, бонусы
│  │  ├─ settings.ts             # язык интерфейса, тема, голос TTS, звук
│  │  ├─ streak.ts               # `stepStreak`: заморозка закрывает один пропущенный день
│  │  ├─ streakEvents.ts         # канал «хранилище → тосты» для событий серии и заморозок
│  │  ├─ achievements.ts         # текущий статус каждого достижения
│  │  ├─ persist.ts              # версионированная схема сейва + миграции + экспорт/импорт; ключи `swedish-app` и `swedish-app-backup` (копия в один слот, которую оставляет импорт)
│  │  ├─ pruneSave.ts            # убирает id удалённого контента, переносит переименованные id слов
│  │  └─ cloudSync.ts, cloudSyncStatus.ts, useCloudSync.ts, supabaseClient.ts   # необязательная синхронизация через Supabase (§7.1)
│  ├─ components/
│  │  ├─ layout/                 # AppShell (шапка, нижняя панель на телефоне), secondaryNav
│  │  ├─ lesson/                 # TheoryView, VocabTable, SwedishText, AudioButton, NextLessonCard
│  │  ├─ quiz/                   # QuizRunner, QuestionRenderer (по компоненту на тип вопроса), AlmostNote, RewardBreakdown, SpecialChars (ряд å ä ö)
│  │  ├─ city/                   # CityMap, BuildingCard, MapBuildingPanel, HistoryCard; art/ (иллюстрации зданий, по файлу на эпоху) и scene/ (изометрическая сцена)
│  │  └─ ui/                     # Dialog, ProgressBar, WalletBar, Fireworks, медали и тосты достижений, NextReviewText, орнаменты (DalaHorse, KurbitsDivider)
│  ├─ pages/
│  │  ├─ HomePage.tsx
│  │  ├─ TracksPage.tsx
│  │  ├─ LevelPage.tsx
│  │  ├─ LessonPage.tsx
│  │  ├─ QuizPage.tsx
│  │  ├─ ResultPage.tsx
│  │  ├─ ReviewPage.tsx          # общая сессия повторения по всем урокам
│  │  ├─ CityPage.tsx
│  │  ├─ ReferenceLayout.tsx     # хаб: вкладки обзоры / банк слов / диалоги
│  │  ├─ ReferenceSummariesPage.tsx, ReferenceArticlePage.tsx, ReferenceWordsPage.tsx
│  │  ├─ ReferenceDialoguesPage.tsx, ReferenceDialoguePage.tsx
│  │  ├─ StatsPage.tsx
│  │  ├─ SettingsPage.tsx
│  │  └─ NotFoundPage.tsx
│  ├─ i18n/
│  │  ├─ index.ts                # `useT`, формы множественного числа
│  │  └─ locales/{ru,en}.json
│  ├─ lib/
│  │  ├─ tts.ts                  # обёртка speechSynthesis с выбором голоса sv-SE
│  │  ├─ sound.ts                # звуки обратной связи, синтезируются через Web Audio API
│  │  ├─ appUpdate.ts            # применяет новую версию service worker, когда на экране нет теста
│  │  ├─ useDocumentTitle.ts     # заголовок вкладки «Страница · Swedish»
│  │  └─ format.ts, shuffle.ts, deepEqual.ts, useCountUp.ts
│  └─ styles/index.css
├─ scripts/
│  ├─ validate-content.ts        # Zod-валидация всех файлов контента и правила создания контента, используется в CI
│  ├─ new-lesson.ts              # генератор папки урока по шаблону
│  └─ screenshots.ts             # пересоздаёт скриншоты README из работающего приложения
├─ tests/                        # Vitest, по файлу на модуль или правило (setup.ts — настройка jsdom)
│  ├─ quiz-engine.test.ts, selection.test.ts, grading.test.ts, generators.test.ts
│  ├─ order-tokens.test.ts, match-state.test.ts, quiz-run-storage.test.ts
│  ├─ gloss.test.ts, option-checks.test.ts, mc-bias.test.ts, question-language.test.ts
│  ├─ lesson-scope.test.ts, word-bank.test.ts, word-forms.test.ts, swedish-text.test.ts, example-line.test.ts
│  ├─ srs-scheduler.test.ts, review-stats.test.ts
│  ├─ economy.test.ts            # кривая цен и XP остаётся в заданном коридоре
│  ├─ perks.test.ts, city-progress.test.ts, city-*.test.ts (сцена, арт, декор, движение)
│  ├─ streak-freezes.test.ts, streak-activity.test.ts, gamification-fixes.test.ts, achievements.test.ts
│  ├─ result-reward-breakdown.test.ts
│  ├─ save-import.test.ts, prune-save.test.ts, cloud-sync-*.test.ts
│  ├─ history-questions.test.ts, dialogue-questions.test.ts, i18n.test.ts
│  └─ content.test.ts            # каждый файл контента проходит свою схему
├─ supabase/
│  └─ schema.sql                 # таблица `swedish_saves` + row-level security (необязательная облачная синхронизация)
├─ docs/                         # баннер и скриншоты README, страница, из которой рендерится превью ссылки
├─ specs/                        # все разделы ТЗ и плановые документы (SPEC.md — их оглавление)
├─ index.html
├─ vite.config.ts
├─ tailwind.config.ts
├─ tsconfig.json
├─ package.json
├─ SPEC.md
├─ SPEC_ru.md
└─ README.md
```

## Один урок — один уровень, а плейлисты сверху

Урок — это **единица контента**, принадлежащая ровно одному уровню: имя папки, `id`
(`sfi-a/greetings`) и единственный элемент в его `levels` говорят одно и то же. Это
проверяет `scripts/validate-content.ts`, так что урок не может разъехаться со своей папкой.

Учебный курс — это **упорядоченный плейлист из id уроков**: `content/curricula/sfi-a.json`
задаёт порядок прохождения внутри уровня. Плейлист может ссылаться на любой id урока, так что
будущий повторительный набор соберётся из нескольких уровней без дублирования контента.

## Справочные материалы — не курс

`content/reference/` и `content/dialogues/` держат то, что не помещается в лестницу
пятиминутных уроков: обзоры системы целиком (группы глаголов, все склонения существительных,
части речи), сгенерированный банк слов — вся лексика приложения во всех формах — и бытовые
диалоги. Ничего из этого не оценивается, не закрывается замком и не привязано к уровню. План
обеих частей лежит в [REFERENCE_ru.md](REFERENCE_ru.md) и [DIALOGUES_ru.md](DIALOGUES_ru.md); в
интерфейс весь раздел входит одним пунктом с тремя вкладками — со ссылками с главной и из списка
тем, а не местом в шапке (шесть пунктов её уже заполняют): глубина без лишнего хрома.
