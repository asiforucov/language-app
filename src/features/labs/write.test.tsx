import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { goldenContext } from '@/test/golden';
import { Component as Hub } from './write.route';
import { Component as Task } from './write-task.route';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

const unit = goldenContext().unit;
const exercise = unit.exercises.find((entry) => entry.type === 'free-write');
if (exercise?.type !== 'free-write') throw new Error('golden writing task missing');

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`write-ui-${counter}`);
});

function Where() {
  const location = useLocation();
  return <output aria-label="where">{location.pathname}</output>;
}

function mount(path: string, fake = false) {
  const user = userEvent.setup(fake ? { advanceTimers: vi.advanceTimersByTime.bind(vi) } : {});
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <Toaster />
        <MemoryRouter initialEntries={[path]}>
          <Where />
          <Routes>
            <Route path="/lab/write" element={<Hub />} />
            <Route path="/lab/write/:taskId" element={<Task />} />
            <Route path="*" element={<p>elsewhere</p>} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

describe('the writing studio hub', () => {
  it('shows the ladder, the task of the current unit and the frames', async () => {
    mount('/lab/write');
    expect(
      await screen.findByRole('heading', { level: 3, name: unit.titleAz }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(`Yaz: ${unit.titleAz}`) })).toHaveAttribute(
      'href',
      `/lab/write/${exercise.id}`,
    );
    expect(screen.getByRole('link', { name: 'Cümlə qurmağa başla' })).toHaveAttribute(
      'href',
      '/practice/write/sentences',
    );
    expect(screen.getByRole('link', { name: /Çərçivəni aç: Xahiş e-poçtu/ })).toHaveAttribute(
      'href',
      '/lab/write/t-request-email',
    );
  });
});

describe('the writing editor', () => {
  it('starts a frame with its gaps, saves the draft by itself and restores it later', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = mount('/lab/write/t-thanks-message', true);
      const box = await screen.findByRole('textbox', { name: 'Mətnini bura yaz' });
      expect((box as HTMLTextAreaElement).value).toContain('Thank you for ___');
      expect(screen.getByText(/Doldurulmamış boşluq: \d+/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Bitirdim, nümunəyə bax' })).toBeDisabled();
      await user.type(box, ' extra');
      expect(await screen.findByText('Saxlanılır…')).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2200);
      });
      expect(await screen.findByText('Qaralama saxlanıldı')).toBeInTheDocument();
      expect((await opened.db.writingDrafts.get('t-thanks-message'))?.text).toContain('extra');
    } finally {
      vi.useRealTimers();
    }
  });

  it('flags a learner error while typing and shows the model only after finishing', async () => {
    const user = mount(`/lab/write/${exercise.id}`);
    const box = await screen.findByRole('textbox', { name: 'Mətnini bura yaz' });
    await user.type(box, 'I am agree with it. It is more better.');
    expect(screen.getByText('I am agree')).toBeInTheDocument();
    expect(screen.queryByText('Nümunə mətn')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Bitirdim, nümunəyə bax' }));
    expect(await screen.findByText('Nümunə mətn')).toBeInTheDocument();
    expect(screen.getByText(exercise.models[0] ?? '')).toBeInTheDocument();
  });

  it('records the self-rating, the error patterns and the minutes, then allows a rewrite', async () => {
    const user = mount(`/lab/write/${exercise.id}`);
    const box = await screen.findByRole('textbox', { name: 'Mətnini bura yaz' });
    await user.type(box, 'I am agree. It is more better.');
    await user.click(screen.getByRole('button', { name: 'Bitirdim, nümunəyə bax' }));
    expect(screen.getByRole('button', { name: 'Qiymətləndirməni saxla' })).toBeDisabled();
    await user.click(await screen.findByRole('radio', { name: /Çətin oldu/ }));
    await user.click(screen.getByRole('button', { name: 'Qiymətləndirməni saxla' }));
    await waitFor(async () => {
      expect(await opened.db.attempts.count()).toBe(1);
    });
    const [attempt] = await opened.db.attempts.toArray();
    expect(attempt).toMatchObject({ exerciseId: exercise.id, correct: false });
    expect((await opened.db.errorNotebook.toArray()).length).toBe(2);
    expect((await opened.db.activity.toArray())[0]?.output).toBeGreaterThan(0);
    await screen.findAllByText('Qiymətləndirmə saxlanıldı');
    await user.click(await screen.findByRole('button', { name: 'Yenidən yaz' }));
    expect(screen.getByRole('textbox', { name: 'Mətnini bura yaz' })).not.toHaveAttribute(
      'readonly',
    );
  });

  it('says plainly when the task does not exist', async () => {
    mount('/lab/write/ex-a1-99-001');
    expect(await screen.findByRole('heading', { name: 'Tapşırıq tapılmadı' })).toBeInTheDocument();
  });
});
