import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo, useState, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { createRecordingPlayer, AudioProvider } from '@/audio/context';
import type { Lesson } from '@/data/schemas';
import { goldenContext } from '@/test/golden';
import { LessonEnvContext } from '../lesson-env';
import { PlaybackProvider } from '../playback';
import { StepGateContext, type StepGate } from '../step-gate';
import { DialogueStep } from './DialogueStep';
import { IntroChunk } from './IntroChunk';
import { IntroGrammar } from './IntroGrammar';
import { IntroWord } from './IntroWord';
import { NoteStep } from './NoteStep';
import { StoryStep } from './StoryStep';

const ctx = goldenContext();
const found = ctx.unit.lessons[0];
if (!found) throw new Error('golden unit has no lessons');
const lesson: Lesson = found;

function renderStep(node: ReactNode) {
  const player = createRecordingPlayer();
  const user = userEvent.setup();
  render(
    <AudioProvider player={player}>
      <LessonEnvContext.Provider value={{ ctx, lesson }}>
        <PlaybackProvider itemKey="step">{node}</PlaybackProvider>
      </LessonEnvContext.Provider>
    </AudioProvider>,
  );
  return { player, user };
}

describe('intro-word', () => {
  it('shows the word, its sounds, meaning and examples', () => {
    renderStep(<IntroWord itemId="w-friend#1" />);
    expect(screen.getByText('friend', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText(/^dost/, { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText(/Əli mənim dostumdur/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /US/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /UK/ })).toBeInTheDocument();
  });

  it('plays the word in the chosen accent', async () => {
    const { player, user } = renderStep(<IntroWord itemId="w-friend#1" />);
    await user.click(screen.getByRole('button', { name: /UK/ }));
    expect(player.calls.at(-1)).toMatchObject({ text: 'friend', accent: 'uk' });
  });

  it('numbers the senses of a word that has several', () => {
    renderStep(<IntroWord itemId="w-welcome#2" />);
    expect(screen.getByText(/2 \/ 2/)).toBeInTheDocument();
  });

  it('renders nothing for an unknown item', () => {
    const { container } = render(
      <LessonEnvContext.Provider value={{ ctx, lesson }}>
        <PlaybackProvider itemKey="x">
          <IntroWord itemId="w-missing#1" />
        </PlaybackProvider>
      </LessonEnvContext.Provider>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('intro-chunk', () => {
  it('shows the phrase, its meaning and the slots', () => {
    renderStep(<IntroChunk itemId="ch-my-name-is" />);
    expect(screen.getByText('My name is Kamran.', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Mənim adım Kamrandır.', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getAllByText('Leyla').length).toBeGreaterThan(0);
  });
});

describe('intro-grammar', () => {
  it('hides the answer of the discovery until the footer action reveals it', async () => {
    function Harness() {
      const [gate, setGate] = useState<StepGate | null>(null);
      const api = useMemo(() => ({ setGate }), []);
      return (
        <StepGateContext.Provider value={api}>
          <IntroGrammar grammarId="g-a1-be-present" part="discovery" />
          <button
            type="button"
            onClick={() => {
              gate?.run();
            }}
          >
            {gate ? gate.label : 'no-gate'}
          </button>
        </StepGateContext.Provider>
      );
    }
    const { user } = renderStep(<Harness />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'step.grammar.show' }));
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'no-gate' })).toBeInTheDocument();
  });

  it('shows only the asked part', () => {
    renderStep(<IntroGrammar grammarId="g-a1-be-present" part="rule" />);
    expect(screen.getByRole('region', { name: 'Qayda' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Özün fərq et' })).not.toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('shows contrast and common mistakes with text, not only colour', () => {
    renderStep(<IntroGrammar grammarId="g-a1-be-present" part="all" />);
    const errors = screen.getByRole('region', { name: 'Tez-tez edilən səhvlər' });
    expect(within(errors).getAllByText('yanlış').length).toBeGreaterThan(0);
    expect(within(errors).getAllByText('düzgün').length).toBeGreaterThan(0);
    expect(screen.getByRole('region', { name: 'Azərbaycanca ilə müqayisə' })).toBeInTheDocument();
  });
});

describe('story-page', () => {
  it('shows the paragraphs and reveals the translation on request', () => {
    const { container } = render(
      <LessonEnvContext.Provider value={{ ctx, lesson }}>
        <PlaybackProvider itemKey="s">
          <StoryStep storyId="st-a1-01" page={0} showTranslation={false} />
        </PlaybackProvider>
      </LessonEnvContext.Provider>,
    );
    expect(container.textContent).toContain('This is Kamran');
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Kamran' })).toBeNull();
    expect(screen.queryByText(/Bu, Kamrandır/)).not.toBeInTheDocument();
    expect(container.querySelectorAll('li').length).toBeGreaterThan(2);
  });

  it('includes the Azerbaijani lines when the translation is on', () => {
    render(
      <LessonEnvContext.Provider value={{ ctx, lesson }}>
        <PlaybackProvider itemKey="s">
          <StoryStep storyId="st-a1-01" page={0} showTranslation />
        </PlaybackProvider>
      </LessonEnvContext.Provider>,
    );
    expect(screen.getByText(/Bu, Kamrandır/)).toBeInTheDocument();
  });

  it('plays the whole page line by line', async () => {
    const { player, user } = renderStep(
      <StoryStep storyId="st-a1-01" page={0} showTranslation={false} />,
    );
    await user.click(screen.getByRole('button', { name: 'Hamısını dinlə' }));
    expect(player.calls.length).toBeGreaterThanOrEqual(4);
    expect(player.calls[0]?.text).toContain('This is Kamran');
  });
});

describe('dialogue', () => {
  it('hides the text in listen mode until it is shown', async () => {
    const { user } = renderStep(
      <DialogueStep dialogueId="dl-a1-01-1" mode="listen" showTranslation={false} />,
    );
    expect(screen.queryByText(/Nice to meet you/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mətni göstər' }));
    expect(screen.getAllByText(/Hello|Nice|Hi/).length).toBeGreaterThan(0);
  });

  it('shows every line in read mode with the translation on request', () => {
    render(
      <LessonEnvContext.Provider value={{ ctx, lesson }}>
        <PlaybackProvider itemKey="d">
          <DialogueStep dialogueId="dl-a1-01-1" mode="read" showTranslation />
        </PlaybackProvider>
      </LessonEnvContext.Provider>,
    );
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(2);
  });

  it('masks the learner lines in role-play until they are said', async () => {
    const { user } = renderStep(
      <DialogueStep dialogueId="dl-a1-01-1" mode="roleplay" showTranslation={false} />,
    );
    const reveal = screen.getAllByRole('button', { name: 'Sətrimi göstər' });
    expect(reveal.length).toBeGreaterThan(0);
    await user.click(reveal[0] as HTMLElement);
    expect(screen.getAllByRole('button', { name: 'Sətrimi göstər' }).length).toBe(
      reveal.length - 1,
    );
  });

  it('plays one line at a time in shadow mode', async () => {
    const { player, user } = renderStep(
      <DialogueStep dialogueId="dl-a1-01-1" mode="shadow" showTranslation={false} />,
    );
    const us = screen.getAllByRole('button', { name: /^US.*Dinlə:/ });
    const uk = screen.getAllByRole('button', { name: /^UK.*Dinlə:/ });
    expect(uk).toHaveLength(us.length);
    await user.click(us[1] as HTMLElement);
    expect(player.calls).toHaveLength(1);
    expect(player.calls[0]?.accent).toBe('us');
    await user.click(uk[1] as HTMLElement);
    expect(player.calls).toHaveLength(2);
    expect(player.calls[1]).toMatchObject({ accent: 'uk', text: player.calls[0]?.text });
  });
});

describe('note', () => {
  it('shows the kind, the title and the text', () => {
    renderStep(<NoteStep noteId="n-a1-01-1" />);
    expect(screen.getByText('Mədəniyyət')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /How are you\?/ })).toBeInTheDocument();
  });
});
