import { ScrollText, type LucideIcon } from 'lucide-react';
import type { I18nKey } from '@/i18n';

/**
 * Destinations that do not earn a slot in the header: it has to stay on one line down to a
 * 390px phone, and six items (home, topics, review, city, stats, settings) already fill it —
 * a seventh does not fit next to Russian labels. The reference lives as a link on the pages a
 * learner is already on: the Topics page header and the foot of the Home page.
 */
export interface SecondaryNavItem {
  to: string;
  icon: LucideIcon;
  key: I18nKey;
}

export const SECONDARY_NAV: SecondaryNavItem[] = [
  { to: '/reference', icon: ScrollText, key: 'nav.reference' },
];
