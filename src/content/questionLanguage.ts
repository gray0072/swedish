import { pairNativeKey, type Choice, type LocalizedString, type Question } from './schema';

const CYRILLIC = /[Ѐ-ӿ]/;

/** True when the text has any Cyrillic letter. */
export const hasCyrillic = (text: string): boolean => CYRILLIC.test(text);

const hasText = (v: string | undefined): boolean => typeof v === 'string' && v.trim().length > 0;

/** A localized text that has a Russian version must carry an English one too. */
function missingEn(value: LocalizedString | undefined): boolean {
  return !!value && hasText(value.ru) && !hasText(value.en);
}

function choiceProblems(choice: Choice, where: string, out: string[]): void {
  if (typeof choice === 'string') {
    if (hasCyrillic(choice)) {
      out.push(`${where}: "${choice}" is Cyrillic inside a plain (Swedish-only) string; make it { ru, en }`);
    }
    return;
  }
  if (choice.sv !== undefined && hasCyrillic(choice.sv)) out.push(`${where}: Cyrillic inside "sv"`);
  if (missingEn(choice)) out.push(`${where}: "${choice.ru}" has no English translation`);
}

/**
 * Interface-language rules for one question, as validate-content.ts enforces them:
 *  (a) fields that are Swedish only (`sv` strings, answers, the left side of a pair, plain
 *      options and tokens) never contain Cyrillic — a hint or a gloss goes into a localized field;
 *  (b) every text that has a Russian version also has an English one, and a match pair carries
 *      `[sv, { ru, en }]` rather than the old plain-string form.
 * Returns human-readable problems; empty when the question is fine.
 */
export function questionLanguageProblems(q: Question): string[] {
  const out: string[] = [];
  const id = q.id;
  if (q.prompt.sv !== undefined && hasCyrillic(q.prompt.sv)) {
    out.push(`${id}: Cyrillic in prompt.sv ("${q.prompt.sv}"); move the hint into \`hint\` { ru, en }`);
  }
  if (missingEn(q.prompt)) out.push(`${id}: prompt has ru but no en`);
  if (missingEn(q.explanation)) out.push(`${id}: explanation has ru but no en`);

  switch (q.type) {
    case 'gap':
    case 'type-answer':
      if (q.hint?.sv !== undefined && hasCyrillic(q.hint.sv)) out.push(`${id}: Cyrillic in hint.sv`);
      if (missingEn(q.hint)) out.push(`${id}: hint "${q.hint?.ru}" has no English translation`);
      for (const a of [...q.answer, ...(q.type === 'gap' ? q.acceptAlso : [])]) {
        if (hasCyrillic(a)) out.push(`${id}: Cyrillic in an accepted answer ("${a}")`);
      }
      break;
    case 'mc':
      q.choices.forEach((c, i) => choiceProblems(c, `${id} choice ${i + 1}`, out));
      break;
    case 'listen':
      if (hasCyrillic(q.audioText)) out.push(`${id}: Cyrillic in audioText`);
      q.choices.forEach((c, i) => choiceProblems(c, `${id} choice ${i + 1}`, out));
      break;
    case 'order':
      q.tokens.forEach((t, i) => choiceProblems(t, `${id} token ${i + 1}`, out));
      break;
    case 'match':
      q.pairs.forEach(([sv, native], i) => {
        const where = `${id} pair ${i + 1}`;
        choiceProblems(sv, `${where} left side`, out);
        if (typeof native === 'string') {
          out.push(`${where}: "${native}" is a plain string; write the right side as { ru, en }`);
        } else {
          if (native.sv !== undefined && hasCyrillic(native.sv)) out.push(`${where}: Cyrillic inside "sv"`);
          if (!hasText(native.ru)) out.push(`${where}: no ru text`);
          if (!hasText(native.en)) out.push(`${where}: "${native.ru}" has no English translation`);
        }
      });
      {
        // Two right-hand sides that read the same in English but differ in Russian: the grader counts
        // them as different, so an English learner could not tell which one is meant.
        const byEn = new Map<string, Set<string>>();
        for (const [, native] of q.pairs) {
          if (typeof native === 'string' || !native.en) continue;
          const key = native.en.trim().toLowerCase();
          byEn.set(key, (byEn.get(key) ?? new Set()).add(pairNativeKey(native)));
        }
        for (const [en, rus] of byEn) {
          if (rus.size > 1) out.push(`${id}: "${en}" is the English side of different Russian sides (${[...rus].join(' | ')})`);
        }
        // The reverse: one Russian side with different English texts. Pairs with the same Russian side are
        // interchangeable for the grader, so the English must read the same too, or an English learner
        // sees two different right-hand texts and one of the matches is quietly accepted.
        const byRu = new Map<string, Set<string>>();
        for (const [, native] of q.pairs) {
          if (typeof native === 'string' || !native.en) continue;
          const key = pairNativeKey(native);
          byRu.set(key, (byRu.get(key) ?? new Set()).add(native.en.trim().toLowerCase()));
        }
        for (const [ru, ens] of byRu) {
          if (ens.size > 1) out.push(`${id}: the Russian side "${ru}" has different English texts (${[...ens].join(' | ')})`);
        }
      }
      break;
    case 'true-false':
      break;
  }
  return out;
}
