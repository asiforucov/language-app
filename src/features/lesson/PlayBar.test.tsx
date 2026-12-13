import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clipKey } from '@/audio/clip-key';
import { ClipFlagProvider } from '@/audio/flag-context';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { PlayBar } from './PlayBar';
import { PlaybackProvider } from './playback';

beforeEach(() => {
  useToastStore.getState().clear();
});

function view(flag: ((key: string) => Promise<void>) | null) {
  const tree = (
    <TooltipProvider>
      <Toaster />
      <PlaybackProvider itemKey="a">
        <PlayBar text="Good morning!" />
      </PlaybackProvider>
    </TooltipProvider>
  );
  render(flag ? <ClipFlagProvider flag={flag}>{tree}</ClipFlagProvider> : tree);
}

describe('reporting a wrong clip', () => {
  it('offers the report only where the app can store it', () => {
    view(null);
    expect(screen.queryByRole('button', { name: 'Bu səs səhvdir' })).not.toBeInTheDocument();
  });

  it('flags the clip of the accent that is in use and says what will happen', async () => {
    const flag = vi.fn(() => Promise.resolve());
    view(flag);
    await userEvent.click(screen.getByRole('button', { name: 'Bu səs səhvdir' }));
    expect(flag).toHaveBeenCalledWith(clipKey('Good morning!', 'us'));
    await waitFor(() => {
      expect(
        screen.getByText('Bildirdin. Bu cümlə indi sistem səsi ilə oxunacaq.'),
      ).toBeInTheDocument();
    });
  });
});
