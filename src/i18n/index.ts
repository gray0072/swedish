import en from './locales/en.json';
import ru from './locales/ru.json';
import { useLanguage } from '@/store/settings';

const dictionaries = { en, ru } as const;
// English is the primary language of the project (see AGENTS.md): en.json defines the
// key set, and ru.json is a translation that must carry exactly the same keys.
type Key = keyof typeof en;
type Lang = keyof typeof dictionaries;

/** Plural forms a `{var|form|form…}` placeholder lists, in this order, per language. */
const PLURAL_ORDER: Record<Lang, Intl.LDMLPluralRule[]> = {
  en: ['one', 'other'],
  ru: ['one', 'few', 'many'],
};

const pluralRules: Record<Lang, Intl.PluralRules> = {
  en: new Intl.PluralRules('en-US'),
  ru: new Intl.PluralRules('ru-RU'),
};

/**
 * Picks the plural form for a count. A placeholder lists the forms in `PLURAL_ORDER`:
 * `one|other` in English ("1 word", "2 words"), `one|few|many` in Russian ("1 слово",
 * "2 слова", "5 слов"). Fractions and anything the list does not cover fall to the last form.
 */
export function pluralForm(forms: string[], n: number, lang: Lang): string {
  const index = PLURAL_ORDER[lang].indexOf(pluralRules[lang].select(n));
  return forms[index >= 0 && index < forms.length ? index : forms.length - 1] ?? '';
}

/**
 * Fills `{name}` with the variable and `{name|form|form…}` with the plural form the variable's
 * number selects, so a string never has to hard-code "1 days" and the key set of both languages
 * stays identical (a Russian string simply lists three forms where English lists two).
 */
export function format(template: string, vars: Record<string, string | number> | undefined, lang: Lang): string {
  if (!vars) return template;
  return template
    .replace(/\{(\w+)\|([^}]*)\}/g, (match, name: string, forms: string) => {
      const value = vars[name];
      if (value === undefined) return match;
      return pluralForm(forms.split('|'), Number(value), lang);
    })
    .replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export function useT() {
  const lang = useLanguage();
  const dict = dictionaries[lang];
  return (key: Key, vars?: Record<string, string | number>) =>
    format(dict[key] ?? dictionaries.en[key] ?? key, vars, lang);
}

export type { Key as I18nKey };
