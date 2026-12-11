import { useEffect } from 'react';
import { useT } from '@/i18n';

/**
 * Sets the browser tab / history title to "Page · Swedish" (just "Swedish" for `null`, as on
 * the home screen). Every routed page calls it, so a screen reader announces the new page after
 * a client-side navigation and the history list is not a column of identical titles. `undefined`
 * leaves the title alone: a page that has not found its content yet (and renders the not-found
 * state, which sets its own title) passes it, because effects run child first and the parent
 * would otherwise overwrite the child's title.
 */
export function useDocumentTitle(page: string | null | undefined): void {
  const app = useT()('app.title');
  useEffect(() => {
    if (page === undefined) return;
    document.title = page ? `${page} · ${app}` : app;
  }, [page, app]);
}
