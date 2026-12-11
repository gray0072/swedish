import type { LocalizedString, VocabItem } from './schema';

export interface WordBankRow {
  /** The item the row shows its forms from (for a verb: the best-documented entry, forms merged). */
  vocab: VocabItem;
  /** The word the row is headed by — for a verb always its infinitive, lower-case, without punctuation. */
  head: string;
  lessonId: string;
  lessonTitle: LocalizedString;
}

export interface WordBankSource {
  vocab: VocabItem;
  lessonId: string;
  lessonTitle: LocalizedString;
}

/** A headword as the word bank spells it: lower-case, no `!` `?` `.`, no `[notes]`, no leading "att". */
export function normalizeLemma(text: string): string {
  return text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[….]{2,}$/u, '')
    .replace(/[!?.,;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/^att\s+/, '');
}

const FINITE_KEYS = ['present', 'past', 'supine', 'imperative'] as const;

const verbForms = (item: VocabItem): Record<string, string | undefined> | null =>
  item.forms && 'infinitive' in item.forms ? (item.forms as Record<string, string | undefined>) : null;

/**
 * finite form → the infinitives it belongs to, from the forms data of every verb in the course:
 * "bor" → bo, "läs" → läsa. How "Läs!" or "bor", entered as headwords, are traced back to a verb.
 */
export function buildFiniteIndex(items: VocabItem[]): Map<string, Set<string>> {
  const index = new Map<string, Set<string>>();
  for (const item of items) {
    const forms = verbForms(item);
    if (item.pos !== 'verb' || !forms?.infinitive) continue;
    const infinitive = normalizeLemma(forms.infinitive);
    for (const key of FINITE_KEYS) {
      const form = forms[key];
      if (!form) continue;
      const name = normalizeLemma(form);
      if (!index.has(name)) index.set(name, new Set());
      index.get(name)!.add(infinitive);
    }
  }
  return index;
}

/**
 * The infinitive a verb entry stands for, or null when it cannot be told. The `forms.infinitive` of
 * the entry wins; an entry without forms is accepted when its headword is a known infinitive, or is
 * a finite form of exactly one known verb. Anything else (a bare passive such as "stängs", a modal
 * without an infinitive) is left out rather than shown under a wrong heading.
 */
export function resolveVerbLemma(
  item: VocabItem,
  finite: Map<string, Set<string>>,
  infinitives: Set<string>,
): string | null {
  const forms = verbForms(item);
  if (forms?.infinitive) return normalizeLemma(forms.infinitive) || null;
  const head = normalizeLemma(item.sv);
  if (!head) return null;
  if (infinitives.has(head)) return head;
  const candidates = finite.get(head);
  return candidates && candidates.size === 1 ? [...candidates][0] : null;
}

/**
 * One row per verb: entries are grouped by infinitive, the row shows the entry spelled like its
 * infinitive when there is one (else the first), with every form any entry documents merged in.
 * `sources` must come in curriculum order; a row points at the first lesson that teaches the verb.
 */
export function buildVerbRows(sources: WordBankSource[], allVerbs: VocabItem[] = sources.map((s) => s.vocab)): WordBankRow[] {
  const finite = buildFiniteIndex(allVerbs);
  const infinitives = new Set<string>();
  for (const item of allVerbs) {
    const forms = verbForms(item);
    if (item.pos === 'verb' && forms?.infinitive) infinitives.add(normalizeLemma(forms.infinitive));
  }

  const groups = new Map<string, WordBankSource[]>();
  for (const source of sources) {
    if (source.vocab.pos !== 'verb') continue;
    const lemma = resolveVerbLemma(source.vocab, finite, infinitives);
    if (!lemma) continue;
    if (!groups.has(lemma)) groups.set(lemma, []);
    groups.get(lemma)!.push(source);
  }

  const rows: WordBankRow[] = [];
  for (const [lemma, group] of groups) {
    const best = group.find((s) => normalizeLemma(s.vocab.sv) === lemma && verbForms(s.vocab)) ?? group.find((s) => verbForms(s.vocab)) ?? group[0];
    const merged: Record<string, string> = {};
    for (const source of [best, ...group]) {
      const forms = verbForms(source.vocab);
      if (!forms) continue;
      for (const [key, value] of Object.entries(forms)) if (value && !merged[key]) merged[key] = value;
    }
    const vocab = {
      ...best.vocab,
      sv: lemma,
      translations: { ...best.vocab.translations, ...best.vocab.lemmaGloss },
      forms: Object.keys(merged).length ? ({ ...merged, infinitive: merged.infinitive ?? lemma } as VocabItem['forms']) : best.vocab.forms,
    };
    rows.push({ vocab, head: lemma, lessonId: group[0].lessonId, lessonTitle: group[0].lessonTitle });
  }
  return rows;
}
