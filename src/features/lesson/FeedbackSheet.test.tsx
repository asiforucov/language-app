import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/data/schemas';
import { checkAnswer } from '@/engine/answer-check';
import { FeedbackSheet } from './FeedbackSheet';
import { PlaybackProvider } from './playback';

const dictation = {
  id: 'ex-a1-01-980',
  type: 'dictation',
  cefr: 'A1',
  skill: 'listening',
  strand: 'input',
  difficulty: 1,
  targets: ['ch-im-from'],
  explainAz: 'İzah.',
  text: 'I work in Baku every day',
} as Exercise;

const listenWord = {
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

function show(exercise: Exercise, text: string) {
  const result = checkAnswer(exercise, { kind: 'text', text });
  render(
    <MemoryRouter>
      <PlaybackProvider itemKey="test">
        <FeedbackSheet
          exercise={exercise}
          result={result}
          again={false}
          last={false}
          onNext={() => undefined}
        />
      </PlaybackProvider>
    </MemoryRouter>,
  );
}

describe('the feedback diff for typed answers', () => {
  it('marks a missing word and a misspelled word separately', () => {
    show(dictation, 'I work Baku every dya');
    expect(screen.getByText('Sənin cavabın:')).toBeInTheDocument();
    const missing = screen.getByText('in', { selector: 'span.border-dashed' });
    expect(missing).toHaveTextContent('(çatışmır)');
    const slip = screen.getByText('dya', { selector: 'del' });
    expect(slip).toHaveTextContent('(yazılışı səhvdir)');
    expect(screen.getByText('day', { selector: 'ins' })).toBeInTheDocument();
  });

  it('marks an extra word', () => {
    show(dictation, 'I work in Baku every day please');
    const extra = screen.getByText('please', { selector: 'del' });
    expect(extra).toHaveTextContent('(artıqdır)');
  });

  it('shows no diff for a correct answer or for a single word', () => {
    show(dictation, 'I work in Baku every day');
    expect(screen.queryByText('Sənin cavabın:')).toBeNull();
  });

  it('shows no diff line for a one word answer', () => {
    show(listenWord, 'frend');
    expect(screen.queryByText('Sənin cavabın:')).toBeNull();
  });
});
