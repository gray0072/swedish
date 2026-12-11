import type { GeneratorConfig, Question, VocabItem } from './schema';
import { hashSeed, mulberry32 } from '../quiz/prng';
import { withoutNotes } from './swedishText';

/**
 * Expands a small vocabulary list (15-25 words) into a large question pool (100+).
 * This is what makes "10 of 100 questions per topic" realistic without asking authors
 * to hand-write a hundred questions per lesson. See SPEC.md §5.5 / §5.7.
 */
export function expandGenerators(
  generators: GeneratorConfig[],
  vocab: VocabItem[],
  lessonId: string,
  synonyms: SynonymIndex = new Map(),
  /**
   * Vocabulary of neighbouring lessons. Used only to fill an option set when the lesson's own
   * words of the right part of speech run out, so a noun is not offered next to a verb.
   */
  extraVocab: VocabItem[] = [],
): Question[] {
  const out: Question[] = [];
  for (const gen of generators) {
    const pool = gen.filter?.pos ? vocab.filter((v) => v.pos === gen.filter!.pos) : vocab;
    switch (gen.type) {
      case 'sv-to-native-mc':
        out.push(...genSvToNativeMc(pool, lessonId, extraVocab));
        break;
      case 'native-to-sv-mc':
        out.push(...genNativeToSvMc(pool, lessonId, extraVocab));
        break;
      case 'type-answer':
        out.push(...genTypeAnswer(pool, lessonId, synonyms));
        break;
      case 'listen-mc':
        out.push(...genListenMc(pool, lessonId, extraVocab));
        break;
      case 'article':
        out.push(...genArticle(pool, lessonId));
        break;
      case 'plural':
        out.push(...genPlural(pool, lessonId));
        break;
      case 'verb-form':
        out.push(...genVerbForm(pool, lessonId, gen.targets ?? ['present', 'past', 'supine']));
        break;
    }
  }
  return out;
}

/** How a word sounds — two items that sound alike can't both be offered as choices. */
const spokenKeys = new WeakMap<VocabItem, string>();
function spokenKey(item: VocabItem): string {
  let key = spokenKeys.get(item);
  if (key === undefined) {
    key = withoutNotes(item.sv).toLowerCase();
    spokenKeys.set(item, key);
  }
  return key;
}

/** The word a generated question is about, as `Question.lemma` carries it. */
const lemmaOf = (item: VocabItem) => withoutNotes(item.sv).toLowerCase();

/**
 * Parts of speech that may share an option set when the exact one runs out. A noun is never
 * offered next to a verb or a conjunction unless nothing else is left in the lesson.
 */
const POS_CLASS: Record<VocabItem['pos'], string> = {
  noun: 'noun',
  verb: 'verb',
  adj: 'modifier',
  adv: 'modifier',
  pron: 'function',
  prep: 'function',
  conjunction: 'function',
  numeral: 'numeral',
  phrase: 'phrase',
  interjection: 'phrase',
};

/** The notes in brackets of a translation: "small (en-word)" → "en-word". */
const notesOf = (translation: string) =>
  [...translation.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim().toLowerCase()).join(' ');

/**
 * The base glosses of a translation: parenthetical notes dropped, split at `,` `;` `/`,
 * lower-cased, a leading "to"/article and a plural "s" removed — "to work (somewhere)" → "work".
 */
const glossCache = new Map<string, string[]>();
function glossesOf(translation: string): string[] {
  const cached = glossCache.get(translation);
  if (cached) return cached;
  const glosses = translation
    .replace(/\([^)]*\)/g, '')
    .split(/[;,/]/)
    .map((g) =>
      g
        .toLowerCase()
        .replace(/[.!?¿¡"«»“”]/g, '')
        .trim()
        .replace(/^(to|a|an|the)\s+/, '')
        .replace(/^(.{4,})s$/, '$1'),
    )
    .filter(Boolean);
  glossCache.set(translation, glosses);
  return glosses;
}

/**
 * Two vocabulary items that mean the same thing: some base gloss is shared in a language
 * ("What time is it?" asked two ways; "sorry" for both förlåt and ursäkta), or the author said
 * so with `synonyms`. Offering both as options would make a right answer look wrong.
 *
 * Two translations that each carry a different note in brackets are told apart on purpose —
 * "small (en-word)" and "small (ett-word)" are forms of one adjective, not synonyms.
 */
interface SynonymProfile {
  names: string[];
  listed: string[];
  notes: { en: string; ru: string };
  glosses: { en: string[]; ru: string[] };
}
// Built once per item: a lesson compares every word with every other, thousands of times over.
const profiles = new WeakMap<VocabItem, SynonymProfile>();
function profileOf(v: VocabItem): SynonymProfile {
  let p = profiles.get(v);
  if (!p) {
    p = {
      names: [v.id, v.sv, withoutNotes(v.sv)].map((n) => n.toLowerCase()),
      listed: (v.synonyms ?? []).map((n) => n.trim().toLowerCase()),
      notes: { en: notesOf(v.translations.en), ru: notesOf(v.translations.ru) },
      glosses: { en: glossesOf(v.translations.en), ru: glossesOf(v.translations.ru) },
    };
    profiles.set(v, p);
  }
  return p;
}

export function areSynonyms(a: VocabItem, b: VocabItem): boolean {
  const pa = profileOf(a);
  const pb = profileOf(b);
  if (pa.listed.some((n) => pb.names.includes(n)) || pb.listed.some((n) => pa.names.includes(n))) return true;
  for (const lang of ['en', 'ru'] as const) {
    const noteA = pa.notes[lang];
    const noteB = pb.notes[lang];
    if (noteA && noteB && noteA !== noteB) continue;
    if (pb.glosses[lang].some((g) => pa.glosses[lang].includes(g))) return true;
  }
  return false;
}

/** How many candidates of one tier are looked at, nearest in length first. */
const NEAREST = 24;

/**
 * Picks the wrong options for `current`. In order of preference:
 * - the same part of speech, then the same broad class (nouns with nouns, function words with
 *   function words) — first from the lesson, then from `extra` (neighbouring lessons); only when
 *   that is not enough, any word of the lesson;
 * - of a similar length — the correct option should not be the longest or shortest by a mile
 *   (`measure` is the text the learner sees: the translation for sv→native, the word otherwise);
 * - never a homograph or a synonym of the answer (see `areSynonyms`), never two synonyms of each other.
 * The length match carries a small seeded jitter, so the same neighbours are not offered every
 * time, yet a lesson always generates the same questions.
 */
function pickDistractors(
  vocab: VocabItem[],
  extra: VocabItem[],
  current: VocabItem,
  count: number,
  seed: string,
  measure: (item: VocabItem) => number = (v) => v.sv.length,
): VocabItem[] {
  const key = spokenKey(current);
  const rng = mulberry32(hashSeed(`${seed}:${current.id}`));
  // Checked as candidates are visited, not up front: the neighbouring lessons hold hundreds of words.
  const fits = (v: VocabItem) => spokenKey(v) !== key && !areSynonyms(current, v);
  const own = vocab.filter((v) => v.id !== current.id);
  const outside = () => extra;
  const target = measure(current);
  // Closest in length first, but with a seeded jitter of a few characters: two words of nearly the
  // same length take turns instead of the same neighbours being offered every time.
  const jitter = Math.max(2, target * 0.25);
  const byCloseness = (list: VocabItem[]) => {
    // Neighbouring lessons can offer hundreds of words: only the nearest few in length matter,
    // so one pass keeps a short sorted list instead of sorting them all.
    const kept: Array<{ v: VocabItem; distance: number }> = [];
    for (const v of list) {
      const distance = Math.abs(measure(v) - target) + rng() * jitter;
      if (kept.length === NEAREST && distance >= kept[NEAREST - 1].distance) continue;
      let at = kept.length;
      while (at > 0 && kept[at - 1].distance > distance) at--;
      kept.splice(at, 0, { v, distance });
      if (kept.length > NEAREST) kept.pop();
    }
    return kept.map(({ v }) => v);
  };
  const samePos = (list: VocabItem[]) => list.filter((v) => v.pos === current.pos);
  const sameClass = (list: VocabItem[]) =>
    list.filter((v) => v.pos !== current.pos && POS_CLASS[v.pos] === POS_CLASS[current.pos]);

  // The right part of speech first (the lesson's words, then neighbouring lessons'), then the same
  // broad class, and only then a word of another kind — a noun next to a verb is the last resort, not a default.
  const tiers: Array<() => VocabItem[]> = [
    () => samePos(own),
    () => samePos(outside()),
    () => sameClass(own),
    () => sameClass(outside()),
    () => own.filter((v) => POS_CLASS[v.pos] !== POS_CLASS[current.pos]),
  ];
  const chosen: VocabItem[] = [];
  const seen = new Set<string>();
  for (const tier of tiers) {
    if (chosen.length >= count) break;
    for (const v of byCloseness(tier())) {
      if (chosen.length >= count) break;
      if (!fits(v) || seen.has(spokenKey(v)) || chosen.some((c) => areSynonyms(c, v))) continue;
      seen.add(spokenKey(v));
      chosen.push(v);
    }
  }
  return chosen;
}

function genSvToNativeMc(vocab: VocabItem[], lessonId: string, extra: VocabItem[]): Question[] {
  const out: Question[] = [];
  for (const item of vocab) {
    // The options are translations, so their length is what has to match.
    const distractors = pickDistractors(vocab, extra, item, 3, `${lessonId}:sv2n`, (v) => v.translations.en.length);
    if (distractors.length < 3) continue;
    out.push({
      id: `${lessonId}/gen-sv2n-${item.id}`,
      type: 'mc',
      difficulty: 1,
      tags: ['generated', 'sv-to-native'],
      generated: true,
      lemma: lemmaOf(item),
      prompt: { ru: `Как переводится «${item.sv}»?`, en: `What does "${item.sv}" mean?` },
      choices: [
        { ru: item.translations.ru, en: item.translations.en },
        ...distractors.map((d) => ({ ru: d.translations.ru, en: d.translations.en })),
      ],
      answer: 0,
      explanation: item.example
        ? { ru: item.example.ru, en: item.example.en }
        : undefined,
    });
  }
  return out;
}

function genNativeToSvMc(vocab: VocabItem[], lessonId: string, extra: VocabItem[]): Question[] {
  const out: Question[] = [];
  for (const item of vocab) {
    const distractors = pickDistractors(vocab, extra, item, 3, `${lessonId}:n2sv`);
    if (distractors.length < 3) continue;
    out.push({
      id: `${lessonId}/gen-n2sv-${item.id}`,
      type: 'mc',
      difficulty: 2,
      tags: ['generated', 'native-to-sv'],
      generated: true,
      lemma: lemmaOf(item),
      prompt: {
        ru: `Как будет по-шведски «${item.translations.ru}»?`,
        en: `How do you say "${item.translations.en}" in Swedish?`,
      },
      choices: [item.sv, ...distractors.map((d) => d.sv)],
      answer: 0,
    });
  }
  return out;
}

/** Swedish words by shared translation, across the whole course: `ru:работать` → arbeta, jobba. */
export type SynonymIndex = Map<string, string[]>;

const translationKeys = (item: VocabItem) => [
  `ru:${item.translations.ru.trim().toLowerCase()}`,
  `en:${item.translations.en.trim().toLowerCase()}`,
];

export function buildSynonymIndex(vocab: VocabItem[]): SynonymIndex {
  const index: SynonymIndex = new Map();
  for (const item of vocab) {
    for (const key of translationKeys(item)) {
      const words = index.get(key) ?? [];
      if (!words.includes(item.sv)) words.push(item.sv);
      index.set(key, words);
    }
  }
  return index;
}

function genTypeAnswer(vocab: VocabItem[], lessonId: string, synonyms: SynonymIndex): Question[] {
  return vocab.map((item) => ({
    id: `${lessonId}/gen-type-${item.id}`,
    type: 'type-answer' as const,
    difficulty: 2,
    tags: ['generated', 'type-answer'],
    generated: true,
    lemma: lemmaOf(item),
    prompt: {
      ru: `Напиши по-шведски: «${item.translations.ru}»`,
      en: `Type in Swedish: "${item.translations.en}"`,
    },
    // "работать" is both arbeta and jobba: any word another lesson gives the same
    // translation is a right answer too. The lesson's own word stays first — it is the one shown.
    answer: [...new Set([item.sv, ...translationKeys(item).flatMap((k) => synonyms.get(k) ?? [])])],
    hint: item.example ? { ru: item.example.ru, en: item.example.en } : undefined,
  }));
}

function genListenMc(vocab: VocabItem[], lessonId: string, extra: VocabItem[]): Question[] {
  const out: Question[] = [];
  for (const item of vocab) {
    const distractors = pickDistractors(vocab, extra, item, 3, `${lessonId}:listen`);
    if (distractors.length < 3) continue;
    out.push({
      id: `${lessonId}/gen-listen-${item.id}`,
      type: 'listen',
      difficulty: 2,
      tags: ['generated', 'listen'],
      generated: true,
      lemma: lemmaOf(item),
      audioText: item.sv,
      prompt: { ru: 'Что ты услышал(а)?', en: 'What did you hear?' },
      choices: [item.sv, ...distractors.map((d) => d.sv)],
      answer: 0,
    });
  }
  return out;
}

function genArticle(vocab: VocabItem[], lessonId: string): Question[] {
  return vocab
    .filter((v) => v.pos === 'noun' && v.gender)
    .map((item) => ({
      id: `${lessonId}/gen-article-${item.id}`,
      type: 'mc' as const,
      difficulty: 2,
      tags: ['generated', 'article'],
      generated: true,
      lemma: lemmaOf(item),
      prompt: {
        ru: `Какой артикль у слова «${item.sv}»?`,
        en: `Which article goes with "${item.sv}"?`,
      },
      choices: item.gender === 'en' ? ['en', 'ett'] : ['ett', 'en'],
      answer: 0,
    }));
}

function genPlural(vocab: VocabItem[], lessonId: string): Question[] {
  return vocab
    .filter((v) => v.pos === 'noun' && v.forms && 'indefPl' in v.forms)
    .map((item) => {
      const forms = item.forms as { indefPl: string };
      return {
        id: `${lessonId}/gen-plural-${item.id}`,
        type: 'type-answer' as const,
        difficulty: 3,
        tags: ['generated', 'plural'],
        generated: true,
        lemma: lemmaOf(item),
        prompt: {
          ru: `Форма множественного числа: «${item.sv}» → ?`,
          en: `Plural form: "${item.sv}" → ?`,
        },
        answer: [forms.indefPl],
      };
    });
}

function genVerbForm(
  vocab: VocabItem[],
  lessonId: string,
  targets: Array<'present' | 'past' | 'supine'>,
): Question[] {
  const out: Question[] = [];
  const labels: Record<string, { ru: string; en: string }> = {
    present: { ru: 'настоящее время', en: 'present tense' },
    past: { ru: 'прошедшее время', en: 'past tense' },
    supine: { ru: 'супин', en: 'supine' },
  };
  for (const item of vocab) {
    if (item.pos !== 'verb' || !item.forms || !('infinitive' in item.forms)) continue;
    for (const target of targets) {
      const forms = item.forms as Record<string, string>;
      const value = forms[target];
      if (!value) continue;
      out.push({
        id: `${lessonId}/gen-verb-${target}-${item.id}`,
        type: 'type-answer',
        difficulty: 3,
        tags: ['generated', 'verb-form', target],
        generated: true,
        lemma: lemmaOf(item),
        prompt: {
          ru: `«${item.sv}» (${item.forms && 'infinitive' in item.forms ? forms.infinitive : item.sv}) в форме «${labels[target].ru}»?`,
          en: `"${item.sv}" in the ${labels[target].en}?`,
        },
        answer: [value],
      });
    }
  }
  return out;
}
