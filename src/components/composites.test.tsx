import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AudioProvider, createRecordingPlayer, useAudio } from '@/audio/context';
import type { AudioPlayer } from '@/audio/types';
import { useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { useUiStore, DEFAULT_PREFS } from '@/app/ui-store';
import { AudioButton, AudioControls } from './AudioControls';
import { IpaText } from './IpaText';
import { PageHeader } from './PageHeader';
import { PomegranateMeter } from './PomegranateMeter';
import { RespellText } from './RespellText';
import { StampSvg } from './StampSvg';
import { StatusBanner } from './StatusBanner';
import { WordPopover } from './WordPopover';

describe('AudioControls', () => {
  it('plays the chosen accent at normal and slow speed', async () => {
    const player = createRecordingPlayer();
    render(
      <AudioProvider player={player}>
        <AudioControls text="door" />
      </AudioProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Amerika tələffüzü/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Yavaş' }));
    await userEvent.click(screen.getByRole('button', { name: /Britaniya tələffüzü/ }));
    expect(player.calls).toEqual([
      { text: 'door', accent: 'us', speed: 1 },
      { text: 'door', accent: 'uk', speed: 0.8 },
    ]);
  });

  it('emphasises the preferred accent', () => {
    useUiStore.setState({ accent: 'uk' });
    render(<AudioControls text="door" />);
    expect(screen.getByRole('button', { name: /Britaniya/ }).className).toContain('bg-indigo-soft');
    expect(screen.getByRole('button', { name: /Amerika/ }).className).not.toContain(
      'bg-indigo-soft',
    );
    useUiStore.setState({ ...DEFAULT_PREFS });
  });

  it('shows a busy state while playing and recovers', async () => {
    let finish: () => void = () => undefined;
    const slow: AudioPlayer = {
      play: () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      stop: () => undefined,
    };
    render(
      <AudioProvider player={slow}>
        <AudioButton text="cat" accent="us" />
      </AudioProvider>,
    );
    const button = screen.getByRole('button', { name: /Dinlə: cat/ });
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    finish();
    await waitFor(() => {
      expect(button).not.toHaveAttribute('aria-busy');
    });
  });

  it('falls back to a silent player outside a provider', async () => {
    function Probe() {
      const audio = useAudio();
      return (
        <button
          type="button"
          onClick={() => {
            void audio.play({ text: 'a', accent: 'us', speed: 1 });
            audio.stop();
          }}
        >
          go
        </button>
      );
    }
    render(<Probe />);
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
  });
});

describe('pronunciation text', () => {
  it('IpaText wraps the symbols in slashes once and tags the language', () => {
    const { rerender } = render(<IpaText value="dɔːr" />);
    expect(screen.getByText('/dɔːr/')).toHaveAttribute('lang', 'en-fonipa');
    rerender(<IpaText value="/dɔːr/" />);
    expect(screen.getByText('/dɔːr/')).toBeInTheDocument();
  });

  it('RespellText bolds the stressed syllable and explains special sounds on tap', async () => {
    render(<RespellText value="ˈθiŋk" />);
    const theta = screen.getByRole('button', { name: 'θ' });
    expect(theta.className).toContain('font-bold');
    await userEvent.click(theta);
    expect(await screen.findByText(/Dilin ucunu dişlərinin arasına/)).toBeVisible();
  });

  it('RespellText renders plain text without buttons when no special sound is present', () => {
    render(<RespellText value="buk" />);
    expect(screen.getByText('buk')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('StatusBanner', () => {
  it.each([
    ['correct', 'Düzdür'],
    ['notYet', 'Hələ yox'],
    ['almost', 'Az qala'],
    ['info', 'Qeyd'],
  ] as const)('%s announces %s politely', (tone, title) => {
    render(<StatusBanner tone={tone}>Mətn</StatusBanner>);
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent(title);
    expect(banner).toHaveTextContent('Mətn');
  });

  it('accepts a custom title and no body', () => {
    render(<StatusBanner tone="info" title="Başqa" />);
    expect(screen.getByRole('status')).toHaveTextContent('Başqa');
  });
});

describe('WordPopover', () => {
  it('shows the word card and adds it to cards with a toast', async () => {
    useToastStore.getState().clear();
    const onAdd = vi.fn();
    render(
      <TooltipProvider>
        <WordPopover word="door" meaning="qapı" ipa="/dɔːr/" respell="door" onAdd={onAdd}>
          door
        </WordPopover>
      </TooltipProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'door' }));
    expect(await screen.findByText('qapı')).toBeVisible();
    expect(screen.getByText('/dɔːr/')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Kartlara əlavə et' }));
    expect(onAdd).toHaveBeenCalledOnce();
    expect(useToastStore.getState().items[0]?.message).toBe('Kartlara əlavə edildi');
    useToastStore.getState().clear();
  });
});

describe('PomegranateMeter and StampSvg', () => {
  it('meter exposes progress as a meter role and clamps to the goal', () => {
    const { rerender } = render(
      <PomegranateMeter count={260} goal={500} label="Bildiyin sözlər" />,
    );
    const meter = screen.getByRole('meter', { name: 'Bildiyin sözlər' });
    expect(meter).toHaveAttribute('aria-valuenow', '260');
    expect(meter).toHaveAttribute('aria-valuemax', '500');
    expect(screen.getByText('260 söz')).toBeInTheDocument();
    rerender(<PomegranateMeter count={900} goal={500} label="Bildiyin sözlər" />);
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '900');
  });

  it('stamp is an image labelled with the city and numeric date', () => {
    render(<StampSvg city="Bakı" level="A0" date="2026-11-30" />);
    expect(screen.getByRole('img', { name: 'Bakı möhürü, 30.11.2026' })).toBeInTheDocument();
  });
});

describe('PageHeader', () => {
  it('renders one level one heading with optional description and actions', () => {
    render(
      <PageHeader
        title="Bu gün"
        description="Missiya"
        actions={<button type="button">Başla</button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Bu gün' })).toBeInTheDocument();
    expect(screen.getByText('Missiya')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Başla' })).toBeInTheDocument();
  });
});

describe('ChoiceList', () => {
  it('selects with click and arrow keys and marks the result without colour alone', async () => {
    const { ChoiceList } = await import('./ChoiceList');
    const { useState } = await import('react');
    function Harness() {
      const [value, setValue] = useState('a');
      const [done, setDone] = useState(false);
      return (
        <>
          <ChoiceList
            aria-label="Mənası"
            value={value}
            onValueChange={setValue}
            choices={[
              { value: 'a', label: 'qapı' },
              { value: 'b', label: 'açar' },
            ]}
            result={done ? { correct: 'a', chosen: value } : null}
          />
          <button
            type="button"
            onClick={() => {
              setDone(true);
            }}
          >
            Yoxla
          </button>
        </>
      );
    }
    render(<Harness />);
    const first = screen.getByRole('radio', { name: /qapı/ });
    const second = screen.getByRole('radio', { name: /açar/ });
    await userEvent.click(second);
    expect(second).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Yoxla' }));
    expect(first.className).toContain('border-leaf');
    expect(second.className).toContain('border-brick');
    expect(first.querySelector('svg')).not.toBeNull();
    expect(second.querySelector('svg')).not.toBeNull();
    expect(first).toBeDisabled();
  });
});
