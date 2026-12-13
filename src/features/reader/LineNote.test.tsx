import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '@/data/db';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { DbProvider } from '@/data/db-context';
import { LineNote } from './LineNote';

describe('a note on a story line', () => {
  it('opens an editor on demand and keeps the note under the line id', async () => {
    const opened = await openDatabase(`line-note-${Math.random().toString(36).slice(2)}`);
    const user = userEvent.setup();
    render(
      <DbProvider value={opened}>
        <TooltipProvider>
          <LineNote targetId="st-a1-01:p3" />
        </TooltipProvider>
      </DbProvider>,
    );
    const toggle = screen.getByRole('button', { name: 'Qeyd' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Şəxsi qeyd')).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.type(await screen.findByLabelText('Şəxsi qeyd'), 'ilk cümlə');
    await user.click(screen.getByRole('button', { name: 'Yadda saxla' }));
    expect(await screen.findByText('Qeyd saxlanıldı')).toBeInTheDocument();
    expect((await opened.db.notes.toArray()).map((row) => row.targetId)).toEqual(['st-a1-01:p3']);
    await user.click(toggle);
    expect(screen.queryByLabelText('Şəxsi qeyd')).not.toBeInTheDocument();
  });
});
