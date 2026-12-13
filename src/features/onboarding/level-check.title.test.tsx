import { act, render, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/routes';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

let opened: OpenedDatabase;

beforeAll(async () => {
  opened = await openDatabase('level-check-title');
  await opened.db.profile.put({
    id: 'me',
    createdAt: '2026-12-01T08:00:00.000Z',
    startLevel: 'A0',
    goals: [],
    interests: [],
    dailyMinutes: 60,
    onboardingDone: true,
  });
});

function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <DbProvider value={opened}>
      <RouterProvider router={router} />
    </DbProvider>,
  );
  return router;
}

describe('the level check route in the real route table', () => {
  it('titles the page from its own dictionary on a direct visit and after a client-side visit', async () => {
    const router = renderApp('/level-check');
    await waitFor(() => {
      expect(document.title).toBe('Səviyyəni yoxla | NarEnglish');
    });
    await act(() => router.navigate('/words'));
    await waitFor(() => {
      expect(document.title).toBe('Sözlər | NarEnglish');
    });
    await act(() => router.navigate('/level-check/result'));
    await waitFor(() => {
      expect(document.title).toBe('Səviyyəni yoxla | NarEnglish');
    });
  });
});
