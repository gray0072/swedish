import { useT, type I18nKey } from '@/i18n';
import type { DueIn, NextReview } from '@/srs/stats';

const DUE_IN_KEYS: Record<DueIn['unit'], I18nKey> = {
  minutes: 'dueIn.minutes',
  hours: 'dueIn.hours',
  tomorrow: 'dueIn.tomorrow',
  days: 'dueIn.days',
};

/** "in 20 min", "in 5 h", "tomorrow", "in 3 days" — the plain-words form of a due time. */
export function useDueInText(): (dueIn: DueIn) => string {
  const t = useT();
  return (dueIn) => t(DUE_IN_KEYS[dueIn.unit], { n: dueIn.n });
}

/**
 * The line for a review deck with nothing due: "All caught up. Next review in 5 h." — the same
 * words on Home and on the Review page, so the two can never disagree about the same deck.
 */
export default function NextReviewText({ review }: { review: NextReview }) {
  const t = useT();
  const dueInText = useDueInText();
  if (review.kind === 'later') return <>{t('review.caughtUp.next', { when: dueInText(review.in) })}</>;
  return <>{t('review.caughtUp')}</>;
}
