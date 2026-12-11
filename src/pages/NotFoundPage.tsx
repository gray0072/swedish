import { Link } from 'react-router-dom';
import { useT, type I18nKey } from '@/i18n';
import { useDocumentTitle } from '@/lib/useDocumentTitle';

/**
 * The not-found state. Rendered in place of a page whose id does not exist (a lesson, a
 * course, a reference summary or dialogue), so it can say what is missing and link to the
 * list where the learner can pick something that does exist; with no props it is the generic
 * 404 with a way home.
 */
export default function NotFoundPage({
  message = 'notFound.page',
  linkTo = '/',
  linkLabel = 'nav.home',
}: {
  message?: I18nKey;
  linkTo?: string;
  linkLabel?: I18nKey;
}) {
  const t = useT();
  useDocumentTitle(t('notFound.title'));
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-semibold">{t('notFound.title')}</h1>
      <p className="mt-2 text-granite dark:text-birch/70">{t(message)}</p>
      <Link
        to={linkTo}
        className="mt-4 inline-flex min-h-11 items-center px-3 text-falu hover:underline dark:text-gold"
      >
        {t(linkLabel)}
      </Link>
    </div>
  );
}
