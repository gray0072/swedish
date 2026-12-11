import { useAppStore } from '@/store/appStore';

/**
 * A whole number with the interface language's thousands separator ("1,000" in English,
 * "1 000" in Russian). The language is read from the store at call time: every screen that
 * prints numbers also calls `useT()`, so a language switch re-renders them anyway.
 */
export function formatNumber(n: number): string {
  const locale = useAppStore.getState().language === 'ru' ? 'ru-RU' : 'en-US';
  return new Intl.NumberFormat(locale).format(Math.round(n));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
