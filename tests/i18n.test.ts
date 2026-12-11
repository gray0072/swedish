import { describe, expect, it } from 'vitest';
import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import { format } from '@/i18n';

const variables = (template: string) =>
  [...new Set([...template.matchAll(/\{(\w+)(?:\|[^}]*)?\}/g)].map((m) => m[1]))].sort();

describe('locales', () => {
  it('ru.json carries exactly the keys of en.json', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
  });

  it('every key uses the same placeholders in both languages', () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(variables(ru[key]), key).toEqual(variables(en[key]));
    }
  });

  it('a plural placeholder lists two forms in English and three in Russian', () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      for (const [, , forms] of en[key].matchAll(/\{(\w+)\|([^}]*)\}/g)) {
        expect(forms.split('|').length, `en ${key}`).toBe(2);
      }
      for (const [, , forms] of ru[key].matchAll(/\{(\w+)\|([^}]*)\}/g)) {
        expect(forms.split('|').length, `ru ${key}`).toBe(3);
      }
    }
  });
});

describe('format', () => {
  it('fills plain placeholders and leaves unknown ones visible', () => {
    expect(format('Hi {name} {other}', { name: 'Ann' }, 'en')).toBe('Hi Ann {other}');
  });

  it('picks the English plural form', () => {
    const t = '{count} {count|word|words}';
    expect(format(t, { count: 1 }, 'en')).toBe('1 word');
    expect(format(t, { count: 2 }, 'en')).toBe('2 words');
    expect(format(t, { count: 0 }, 'en')).toBe('0 words');
  });

  it('picks the Russian one / few / many form', () => {
    const t = '{count} {count|слово|слова|слов}';
    expect(format(t, { count: 1 }, 'ru')).toBe('1 слово');
    expect(format(t, { count: 2 }, 'ru')).toBe('2 слова');
    expect(format(t, { count: 5 }, 'ru')).toBe('5 слов');
    expect(format(t, { count: 11 }, 'ru')).toBe('11 слов');
    expect(format(t, { count: 21 }, 'ru')).toBe('21 слово');
    expect(format(t, { count: 22 }, 'ru')).toBe('22 слова');
  });

  it('reads the real strings that used to print "1 days" and "1 free hints"', () => {
    expect(format(ru['wallet.streak'], { count: 1 }, 'ru')).toBe('день подряд');
    expect(format(ru['wallet.streak'], { count: 5 }, 'ru')).toBe('дней подряд');
    expect(format(en['perk.hintToken.effect'], { value: 1 }, 'en')).toBe('1 free hint in every quiz run');
    expect(format(en['perk.streakFreeze.effect'], { value: 1 }, 'en')).toBe('1 more streak freeze can be stored');
    expect(format(ru['home.dueReviews.count'], { count: 2 }, 'ru')).toBe('слова ждут повторения');
  });
});
