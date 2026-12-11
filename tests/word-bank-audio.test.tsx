import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ReferenceWordsPage from '@/pages/ReferenceWordsPage';

// The page must never reach the speech engine here: the whole of `@/lib/tts` is replaced.
const listen = vi.fn();
vi.mock('@/lib/tts', () => ({
  listenSwedish: (text: string) => listen(text),
  speakableSwedish: (text: string) => text,
}));

afterEach(() => {
  cleanup();
  listen.mockClear();
});

describe('word bank audio', () => {
  it('speaks a Swedish form when it is pressed, like the play button beside the headword', () => {
    render(
      <MemoryRouter>
        <ReferenceWordsPage />
      </MemoryRouter>,
    );
    // The verbs view opens first; "bokstaverade" is the preterite of the first verb of the course.
    const form = screen.getAllByRole('button').find((b) => b.textContent === 'bokstaverade');
    expect(form, 'a form button for "bokstaverade"').toBeDefined();
    fireEvent.click(form!);
    expect(listen).toHaveBeenCalledWith('bokstaverade');
  });

  it('does not make an absent form a button', () => {
    render(
      <MemoryRouter>
        <ReferenceWordsPage />
      </MemoryRouter>,
    );
    const dashes = screen.getAllByText('—');
    expect(dashes.length).toBeGreaterThan(0);
    for (const dash of dashes) expect(dash.closest('button')).toBeNull();
  });
});
