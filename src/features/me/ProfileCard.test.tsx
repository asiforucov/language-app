import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useShellStore } from '@/app/shell-store';
import { useUiStore } from '@/app/ui-store';
import { levelProgress } from '@/engine/xp';
import { ProfileCard } from './ProfileCard';

beforeEach(() => {
  useUiStore.setState({ quiet: false });
  useShellStore.setState({ xp: 0, streakDays: 0 });
});

describe('the profile card', () => {
  it('shows the rank, the streak and what is left to the next level', () => {
    useShellStore.setState({ xp: 350, streakDays: 4 });
    const progress = levelProgress(350);
    render(<ProfileCard />);
    expect(screen.getAllByText('Yolçu').length).toBeGreaterThan(0);
    expect(screen.getByText('Rütbə 2: Yolçu')).toBeInTheDocument();
    expect(
      screen.getByText(`Növbəti rütbəyə qədər: ${progress.needed - progress.into} xal`),
    ).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Xal' })).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('disappears completely in quiet mode', () => {
    useUiStore.setState({ quiet: true });
    const { container } = render(<ProfileCard />);
    expect(container).toBeEmptyDOMElement();
  });
});
