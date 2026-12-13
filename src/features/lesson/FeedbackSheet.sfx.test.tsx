import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '@/data/schemas';
import { checkAnswer } from '@/engine/answer-check';
import { FeedbackSheet } from './FeedbackSheet';
import { PlaybackProvider } from './playback';

const played = vi.hoisted(() => ({ calls: [] as string[] }));

vi.mock('@/audio/sfx-player', () => ({
  playSfx: (sfx: string) => {
    played.calls.push(sfx);
  },
}));

const exercise = {
  id: 'ex-a1-01-981',
  type: 'listen-type',
  cefr: 'A1',
  skill: 'listening',
  strand: 'input',
  difficulty: 1,
  targets: ['w-friend#1'],
  explainAz: 'İzah.',
  audioText: 'friend',
  accepted: ['friend'],
} as Exercise;

function show(text: string) {
  render(
    <MemoryRouter>
      <PlaybackProvider itemKey="test">
        <FeedbackSheet
          exercise={exercise}
          result={checkAnswer(exercise, { kind: 'text', text })}
          again={false}
          last={false}
          onNext={() => undefined}
        />
      </PlaybackProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  played.calls = [];
});

describe('the sound that goes with the feedback', () => {
  it('plays the right sound for a right answer', () => {
    show('friend');
    expect(played.calls).toEqual(['correct']);
  });

  it('plays the soft not-yet sound for a wrong answer', () => {
    show('frend');
    expect(played.calls).toEqual(['notYet']);
  });
});
