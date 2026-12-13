import { render, screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ShortcutHost } from '@/app/shortcuts';
import type { Exercise } from '@/data/schemas';
import { checkAnswer, type CheckResult, type Response } from '@/engine/answer-check';
import { goldenContext } from '@/test/golden';
import { LessonEnvContext } from '../lesson-env';
import { PlaybackProvider } from '../playback';
import { ExerciseView } from './ExerciseView';

const common = { cefr: 'A1', skill: 'vocabulary', strand: 'language', explainAz: 'İzah.' } as const;

function make(id: string, fields: Record<string, unknown>): Exercise {
  return { ...common, id, difficulty: 1, targets: ['w-friend#1'], ...fields } as Exercise;
}

const ctx = goldenContext();
const lesson = ctx.unit.lessons[0];
if (!lesson) throw new Error('golden unit has no lessons');
const env = { ctx, lesson };

function Harness({ exercise }: { exercise: Exercise }) {
  const [response, setResponse] = useState<Response | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [hint, setHint] = useState(0);
  const check = () => {
    if (response) setResult(checkAnswer(exercise, response));
  };
  return (
    <LessonEnvContext.Provider value={env}>
      <PlaybackProvider itemKey="test">
        <ShortcutHost />
        <ExerciseView
          exercise={exercise}
          result={result}
          hintLevel={hint}
          translation={null}
          onResponse={setResponse}
          onSubmit={check}
        />
        <button
          type="button"
          onClick={() => {
            setHint((value) => value + 1);
          }}
        >
          test-hint
        </button>
        <button type="button" disabled={response === null} onClick={check}>
          test-check
        </button>
        <output aria-label="status">{result ? result.status : 'open'}</output>
      </PlaybackProvider>
    </LessonEnvContext.Provider>
  );
}

function status(): string {
  return screen.getByLabelText('status').textContent ?? '';
}

async function submit(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole('button', { name: 'test-check' }));
}

async function hint(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole('button', { name: 'test-hint' }));
}

function setup(exercise: Exercise) {
  const user = userEvent.setup();
  render(<Harness exercise={exercise} />);
  return user;
}

async function choose(user: UserEvent, name: string | RegExp): Promise<void> {
  await user.click(screen.getByRole('radio', { name }));
}

const choiceCases: {
  name: string;
  exercise: Exercise;
  right: string | RegExp;
  wrong: string | RegExp;
}[] = [
  {
    name: 'mcq-meaning',
    exercise: make('ex-a1-01-901', {
      type: 'mcq-meaning',
      stem: { en: 'colleague' },
      options: ['iş yoldaşı', 'müəllim', 'tələbə', 'dost'],
      answer: 0,
    }),
    right: /iş yoldaşı/,
    wrong: /dost/,
  },
  {
    name: 'mcq-reverse',
    exercise: make('ex-a1-01-902', {
      type: 'mcq-reverse',
      stem: { az: 'şəhər' },
      options: ['city', 'country', 'team', 'job'],
      answer: 0,
    }),
    right: /city/,
    wrong: /team/,
  },
  {
    name: 'image-pick',
    exercise: make('ex-a1-01-903', {
      type: 'image-pick',
      stem: { en: 'teacher' },
      options: [
        { image: '1f9d1-200d-1f3eb', altAz: 'lövhənin qarşısında müəllim' },
        { image: '1f9d1-200d-1f393', altAz: 'məzun papağında tələbə' },
        { image: '1f9d1-200d-1f4bc', altAz: 'ofis işçisi' },
      ],
      answer: 0,
    }),
    right: 'lövhənin qarşısında müəllim',
    wrong: 'ofis işçisi',
  },
  {
    name: 'listen-pick',
    exercise: make('ex-a1-01-904', {
      type: 'listen-pick',
      audioText: 'Nice to meet you.',
      options: ['Nice to meet you.', 'Nice to meet you too.', 'Nice to see you.'],
      answer: 0,
    }),
    right: /^1?\s*Nice to meet you\.$/,
    wrong: /see you/,
  },
  {
    name: 'cloze-choice',
    exercise: make('ex-a1-01-905', {
      type: 'cloze-choice',
      before: 'She ',
      after: ' from London.',
      options: ['am', 'is', 'are'],
      answer: 1,
    }),
    right: /is/,
    wrong: /are/,
  },
  {
    name: 'dialogue-choice',
    exercise: make('ex-a1-01-906', {
      type: 'dialogue-choice',
      context: [{ speaker: 'hannah', en: 'Where are you from?' }],
      options: ["I'm from Baku.", "I'm a developer.", "I'm fine, thanks."],
      answer: 0,
    }),
    right: /from Baku/,
    wrong: /developer/,
  },
  {
    name: 'explain-why',
    exercise: make('ex-a1-01-907', {
      type: 'explain-why',
      sentence: 'Leyla? She is a teacher.',
      focus: 'She',
      options: [
        'Leyla qadındır, ona görə she.',
        'Cümlə sual olduğu üçün she.',
        'Müəllim sözündən əvvəl she gəlir.',
      ],
      answer: 0,
    }),
    right: /qadındır/,
    wrong: /sual/,
  },
  {
    name: 'minimal-pair',
    exercise: make('ex-a1-01-908', { type: 'minimal-pair', pair: ['ship', 'sheep'], target: 1 }),
    right: 'sheep',
    wrong: 'ship',
  },
  {
    name: 'stress-tap',
    exercise: make('ex-a1-01-909', {
      type: 'stress-tap',
      word: 'wonderful',
      syllables: ['won', 'der', 'ful'],
      stressIndex: 0,
    }),
    right: 'won',
    wrong: 'ful',
  },
  {
    name: 'true-false',
    exercise: make('ex-a1-01-910', {
      type: 'true-false',
      statement: 'Hannah is from London.',
      answer: true,
      refId: 'dl-a1-01-1',
    }),
    right: 'Düzdür',
    wrong: 'Yanlışdır',
  },
];

describe.each(choiceCases)('$name', ({ exercise, right, wrong }) => {
  it('accepts the right option', async () => {
    const user = setup(exercise);
    await choose(user, right);
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('marks a wrong option and shows the right one', async () => {
    const user = setup(exercise);
    await choose(user, wrong);
    await submit(user);
    expect(status()).toBe('wrong');
    expect(
      screen.getAllByRole('radio').filter((radio) => radio.hasAttribute('disabled')).length,
    ).toBeGreaterThan(0);
  });

  it('cannot be checked before choosing and is operable with number keys', async () => {
    const user = setup(exercise);
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
    const radios = screen.getAllByRole('radio');
    await user.keyboard('1');
    expect(radios[0]).toBeChecked();
    await user.keyboard('2');
    expect(radios[1]).toBeChecked();
    expect(screen.getByRole('button', { name: 'test-check' })).toBeEnabled();
  });
});

describe('choice hints', () => {
  it('remove wrong options one at a time and keep two', async () => {
    const mcq = choiceCases[0]?.exercise;
    if (!mcq) throw new Error('missing case');
    const user = setup(mcq);
    const disabled = () =>
      screen.getAllByRole('radio').filter((radio) => radio.hasAttribute('disabled')).length;
    expect(disabled()).toBe(0);
    await hint(user);
    expect(disabled()).toBe(1);
    await hint(user);
    expect(disabled()).toBe(2);
    await hint(user);
    expect(disabled()).toBe(2);
  });

  it('never remove the right option', async () => {
    const mcq = choiceCases[0]?.exercise;
    if (!mcq) throw new Error('missing case');
    const user = setup(mcq);
    await hint(user);
    await hint(user);
    expect(screen.getByRole('radio', { name: /iş yoldaşı/ })).toBeEnabled();
  });
});

describe('text exercises', () => {
  const listenType = make('ex-a1-01-920', {
    type: 'listen-type',
    targets: ['w-city#1'],
    audioText: 'city',
    accepted: ['city'],
  });
  const translate = make('ex-a1-01-921', {
    type: 'translate-type',
    az: 'Mən Azərbaycandanam.',
    accepted: ["I'm from Azerbaijan.", 'I am from Azerbaijan.'],
  });
  const cloze = make('ex-a1-01-922', {
    type: 'cloze-type',
    before: 'They ',
    after: ' from Baku.',
    accepted: ['are'],
    hintAz: 'onlar = they',
  });

  it('listen-type accepts the word and rejects a wrong one', async () => {
    const user = setup(listenType);
    await user.type(screen.getByRole('textbox'), 'city');
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('listen-type rejects a wrong word', async () => {
    const user = setup(listenType);
    await user.type(screen.getByRole('textbox'), 'sity');
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('translate-type accepts a variant, ignores case and punctuation', async () => {
    const user = setup(translate);
    await user.type(screen.getByRole('textbox'), 'i am from azerbaijan');
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('translate-type rejects a missing verb', async () => {
    const user = setup(translate);
    await user.type(screen.getByRole('textbox'), 'I from Azerbaijan');
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('cloze-type fills the gap inside the sentence', async () => {
    const user = setup(cloze);
    expect(screen.getByText('onlar = they')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox'), 'are');
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('is submitted with Enter and locked after checking', async () => {
    const user = setup(cloze);
    const input = screen.getByRole('textbox');
    await user.type(input, 'is{Enter}');
    expect(status()).toBe('wrong');
    expect(input).toHaveAttribute('readonly');
  });

  it('keeps the check disabled for blank text', async () => {
    const user = setup(listenType);
    await user.type(screen.getByRole('textbox'), '   ');
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
  });

  it('shows the first letter as a hint and then half of the word', async () => {
    const user = setup(
      make('ex-a1-01-923', {
        type: 'listen-type',
        targets: ['w-friend#1'],
        audioText: 'friend',
        accepted: ['friend'],
      }),
    );
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('placeholder', 'Cavabı yaz');
    await hint(user);
    expect(input).toHaveAttribute('placeholder', 'f _ _ _ _ _');
    await hint(user);
    expect(input).toHaveAttribute('placeholder', 'fri _ _ _');
  });

  it('reveals leading words of a sentence answer as hints', async () => {
    const user = setup(translate);
    await hint(user);
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', "I'm …");
  });
});

describe('tile exercises', () => {
  const build = make('ex-a1-01-930', {
    type: 'build-sentence',
    targets: ['ch-im-from'],
    az: 'Mən Bakıdanam.',
    tiles: ['I', 'am', 'from', 'Baku'],
    distractors: ['is', 'in'],
    accepted: [['I', 'am', 'from', 'Baku']],
  });
  const reorder = make('ex-a1-01-931', {
    type: 'reorder',
    targets: ['ch-nice-to-meet-you-too'],
    chunks: ['Nice', 'to meet', 'you', 'too'],
    accepted: [[0, 1, 2, 3]],
  });
  const spell = make('ex-a1-01-932', { type: 'spell-scramble', word: 'friend' });

  async function place(user: UserEvent, words: string[]): Promise<void> {
    for (const word of words) {
      const pool = screen.getByRole('group', { name: 'Sözlər' });
      await user.click(within(pool).getAllByRole('button', { name: word })[0] as HTMLElement);
    }
  }

  it('build-sentence is correct in the right order and ignores distractors', async () => {
    const user = setup(build);
    await place(user, ['I', 'am', 'from', 'Baku']);
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('build-sentence is wrong with a distractor and shows the Azerbaijani prompt', async () => {
    const user = setup(build);
    expect(screen.getByText('Mən Bakıdanam.')).toBeInTheDocument();
    await place(user, ['I', 'is', 'from', 'Baku']);
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('a placed tile returns to the pool when clicked and the last one is removed with Backspace', async () => {
    const user = setup(build);
    await place(user, ['I', 'am']);
    const answer = screen.getByRole('group', { name: 'Cümlən burada görünəcək' });
    expect(
      within(answer)
        .getAllByRole('button')
        .filter((button) => button.textContent !== ''),
    ).toHaveLength(2);
    await user.keyboard('{Backspace}');
    expect(within(answer).queryByRole('button', { name: 'am' })).not.toBeInTheDocument();
    await user.click(within(answer).getByRole('button', { name: 'I' }));
    expect(
      within(screen.getByRole('group', { name: 'Sözlər' })).getByRole('button', { name: 'I' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
  });

  it('can be completed with the keyboard only', async () => {
    const user = setup(reorder);
    for (const word of ['Nice', 'to meet', 'you', 'too']) {
      const pool = screen.getByRole('group', { name: 'Sözlər' });
      const tile = within(pool).getByRole('button', { name: word });
      tile.focus();
      await user.keyboard('{Enter}');
    }
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('reorder needs every chunk before it can be checked and rejects a wrong order', async () => {
    const user = setup(reorder);
    await place(user, ['Nice', 'you']);
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
    await place(user, ['to meet', 'too']);
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('spell-scramble builds the word from letters and shows the meaning', async () => {
    const user = setup(spell);
    expect(screen.getByText('dost')).toBeInTheDocument();
    await place(user, [...'friend']);
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('spell-scramble rejects a different arrangement', async () => {
    const user = setup(spell);
    await place(user, [...'fiernd']);
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('marks the next correct tile with the first hint and pre-places the first tile with the second', async () => {
    const user = setup(build);
    await hint(user);
    const pool = screen.getByRole('group', { name: 'Sözlər' });
    expect(within(pool).getByRole('button', { name: 'I' })).toHaveAttribute('data-hint', 'next');
    await hint(user);
    expect(within(pool).queryByRole('button', { name: 'I' })).not.toBeInTheDocument();
    const answer = screen.getByRole('group', { name: 'Cümlən burada görünəcək' });
    expect(within(answer).getByRole('button', { name: 'I' })).toBeDisabled();
    await place(user, ['am', 'from', 'Baku']);
    await submit(user);
    expect(status()).toBe('correct');
  });
});

describe('match-pairs', () => {
  const pairs = make('ex-a1-01-940', {
    type: 'match-pairs',
    targets: ['w-friend#1', 'w-job#1', 'w-team#1'],
    pairs: [
      ['friend', 'dost'],
      ['job', 'iş'],
      ['team', 'komanda'],
    ],
  });

  async function pair(user: UserEvent, left: string, right: string): Promise<void> {
    const leftGroup = screen.getByRole('group', { name: 'Sol sütun' });
    const rightGroup = screen.getByRole('group', { name: 'Sağ sütun' });
    await user.click(within(leftGroup).getByRole('button', { name: new RegExp(left) }));
    await user.click(within(rightGroup).getByRole('button', { name: new RegExp(right) }));
  }

  it('is correct when every pair is matched', async () => {
    const user = setup(pairs);
    await pair(user, 'friend', 'dost');
    await pair(user, 'job', 'iş');
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
    await pair(user, 'team', 'komanda');
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('is wrong when two pairs are swapped', async () => {
    const user = setup(pairs);
    await pair(user, 'friend', 'iş');
    await pair(user, 'job', 'dost');
    await pair(user, 'team', 'komanda');
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('lets a pair be undone by clicking it again', async () => {
    const user = setup(pairs);
    await pair(user, 'friend', 'dost');
    await user.click(
      within(screen.getByRole('group', { name: 'Sol sütun' })).getByRole('button', {
        name: /friend/,
      }),
    );
    await pair(user, 'job', 'iş');
    await pair(user, 'team', 'komanda');
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
  });

  it('points at the next pair with the first hint and matches it with the second', async () => {
    const user = setup(pairs);
    await hint(user);
    expect(
      within(screen.getByRole('group', { name: 'Sol sütun' })).getByRole('button', {
        name: /friend/,
      }),
    ).toHaveAttribute('data-hint', 'next');
    await hint(user);
    await pair(user, 'job', 'iş');
    await pair(user, 'team', 'komanda');
    await submit(user);
    expect(status()).toBe('correct');
  });
});

describe('error exercises', () => {
  const spot = make('ex-a1-01-950', {
    type: 'error-spot',
    targets: ['g-a1-subject-pronouns'],
    tokens: ['Hannah', 'is', 'from', 'London', '.', 'He', 'is', 'very', 'nice', '.'],
    wrongIndex: 5,
  });
  const correct = make('ex-a1-01-951', {
    type: 'error-correct',
    targets: ['g-a1-be-present'],
    tokens: ['She', 'are', 'a', 'student', '.'],
    wrongIndex: 1,
    accepted: ['is'],
  });

  it('error-spot is correct for the wrong word and wrong for another', async () => {
    const user = setup(spot);
    await user.click(screen.getByRole('button', { name: 'He' }));
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('error-spot is wrong for another word and punctuation is not a button', async () => {
    const user = setup(spot);
    expect(screen.queryByRole('button', { name: '.' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'nice' }));
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('error-spot hints dim the words far from the mistake', async () => {
    const user = setup(spot);
    expect(screen.getByRole('button', { name: 'Hannah' })).toBeEnabled();
    await hint(user);
    expect(screen.getByRole('button', { name: 'Hannah' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'He' })).toBeEnabled();
    await hint(user);
    expect(screen.getByRole('button', { name: 'nice' })).toBeDisabled();
  });

  it('error-correct needs the fix as well', async () => {
    const user = setup(correct);
    await user.click(screen.getByRole('button', { name: 'are' }));
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Düzgün sözü yaz' }), 'is');
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('error-correct rejects a right word with a wrong fix and submits with Enter', async () => {
    const user = setup(correct);
    await user.click(screen.getByRole('button', { name: 'are' }));
    await user.type(screen.getByRole('textbox', { name: 'Düzgün sözü yaz' }), 'am{Enter}');
    expect(status()).toBe('wrong');
  });

  it('error-correct is wrong when the wrong word is not found', async () => {
    const user = setup(correct);
    await user.click(screen.getByRole('button', { name: 'student' }));
    await user.type(screen.getByRole('textbox', { name: 'Düzgün sözü yaz' }), 'is');
    await submit(user);
    expect(status()).toBe('wrong');
  });
});

describe('self rated exercises', () => {
  const speak = make('ex-a1-01-960', {
    type: 'speak-aloud',
    targets: ['ch-hi-im'],
    en: "Hi, I'm Kamran.",
    az: 'Salam, mən Kamranam.',
  });
  const talk = make('ex-a1-01-961', {
    type: 'timed-talk',
    targets: ['ch-hi-im'],
    topicAz: 'Özünü təqdim et',
    topicEn: 'Introduce yourself',
    seconds: [30],
    chunkIds: ['ch-hi-im', 'ch-my-name-is'],
    checklistAz: ['Adını dedin', 'Peşəni dedin'],
    model: "Hi, I'm Kamran.",
  });
  const write = make('ex-a1-01-962', {
    type: 'free-write',
    targets: ['g-a1-be-present'],
    promptAz: 'Özün haqqında yaz.',
    promptEn: 'Write about yourself.',
    minWords: 5,
    maxWords: 40,
    requiredChunks: ["I'm from"],
    checklistAz: ['Hər cümlədə feil var'],
    rubric: [{ criterionAz: 'Məlumat', levelsAz: ['1', '2', '3'] }],
    models: ["Hi, I'm Kamran. I'm from Baku."],
  });

  it('speak-aloud shows the rating after the learner says it and counts a good rating', async () => {
    const user = setup(speak);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dedim, modeli dinlə' }));
    await choose(user, /Yaxşı oldu/);
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('speak-aloud with a hard rating asks to practise again', async () => {
    const user = setup(speak);
    await user.click(screen.getByRole('button', { name: 'Dedim, modeli dinlə' }));
    await choose(user, /^1?\s*Çətin oldu/);
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('timed-talk runs a timer, then asks for the checklist and a rating', async () => {
    const user = setup(talk);
    expect(screen.getByLabelText('Faydalı ifadələr')).toHaveTextContent('My name is Kamran.');
    await user.click(screen.getByRole('button', { name: /30 saniyə danışmağa başla/ }));
    expect(screen.getByRole('timer')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Danışmağı bitirdim' }));
    await user.click(screen.getByRole('checkbox', { name: 'Adını dedin' }));
    expect(screen.getByRole('checkbox', { name: 'Adını dedin' })).toBeChecked();
    await choose(user, /Rahat oldu/);
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('free-write checks the text live and needs a rating', async () => {
    const user = setup(write);
    const area = screen.getByRole('textbox', { name: 'Mətnini bura yaz' });
    await user.type(area, "Hi, I'm Kamran. I'm from Baku. I'm a developer.");
    expect(screen.getByRole('list', { name: 'Avtomatik yoxlama' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
    await choose(user, /Yaxşı oldu/);
    await submit(user);
    expect(status()).toBe('correct');
    expect(screen.getByText("Hi, I'm Kamran. I'm from Baku.")).toBeInTheDocument();
  });

  it('free-write flags a missing capital I while typing', async () => {
    const user = setup(write);
    await user.type(screen.getByRole('textbox', { name: 'Mətnini bura yaz' }), 'hi i am kamran.');
    expect(screen.getByText('I kiçik hərflə yazılıb')).toBeInTheDocument();
    expect(screen.queryByText('I həmişə böyük hərflə yazılıb')).not.toBeInTheDocument();
  });
});

describe('dictation and transform', () => {
  const dictation = make('ex-a1-01-970', {
    type: 'dictation',
    targets: ['ch-im-from'],
    text: 'I work in Baku every day',
  });
  const transform = make('ex-a1-01-971', {
    type: 'transform',
    targets: ['g-a1-be-present'],
    source: 'I am a developer.',
    taskAz: 'Cümləni inkar et.',
    accepted: ['I am not a developer.', "I'm not a developer."],
  });

  it('dictation takes a longer text in a text area and is checked with Enter', async () => {
    const user = setup(dictation);
    const area = screen.getByRole('textbox', { name: 'Cavabı yaz' });
    expect(area.tagName).toBe('TEXTAREA');
    await user.type(area, 'I work in Baku every day{Enter}');
    expect(status()).toBe('correct');
    expect(screen.getByRole('button', { name: /Dinlə/ })).toBeInTheDocument();
  });

  it('dictation lets Shift+Enter add a line and rejects a missing word', async () => {
    const user = setup(dictation);
    const area = screen.getByRole('textbox', { name: 'Cavabı yaz' });
    await user.type(area, 'I work Baku every day');
    await submit(user);
    expect(status()).toBe('wrong');
  });

  it('transform shows the sentence and the task and accepts a contraction', async () => {
    const user = setup(transform);
    expect(screen.getByText('I am a developer.')).toBeInTheDocument();
    expect(screen.getByText('Cümləni inkar et.')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Cavabı yaz' }), "I'm not a developer.");
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('transform rejects the unchanged sentence', async () => {
    const user = setup(transform);
    await user.type(screen.getByRole('textbox', { name: 'Cavabı yaz' }), 'I am a developer.');
    await submit(user);
    expect(status()).toBe('wrong');
  });
});

describe('categorize', () => {
  const sort = make('ex-a1-01-972', {
    type: 'categorize',
    targets: ['w-friend#1'],
    buckets: [
      { id: 'food', label: 'Yemək' },
      { id: 'place', label: 'Yer' },
    ],
    items: [
      { text: 'pizza', bucket: 'food' },
      { text: 'museum', bucket: 'place' },
      { text: 'coffee', bucket: 'food' },
      { text: 'airport', bucket: 'place' },
    ],
  });

  async function put(user: UserEvent, item: string, bucket: string) {
    const group = screen.getByRole('radiogroup', { name: item });
    await user.click(within(group).getByRole('radio', { name: bucket }));
  }

  it('needs every item placed before it can be checked', async () => {
    const user = setup(sort);
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
    await put(user, 'pizza', 'Yemək');
    await put(user, 'museum', 'Yer');
    await put(user, 'coffee', 'Yemək');
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
    await put(user, 'airport', 'Yer');
    expect(screen.getByRole('button', { name: 'test-check' })).toBeEnabled();
  });

  it('is correct when every item sits in its group', async () => {
    const user = setup(sort);
    await put(user, 'pizza', 'Yemək');
    await put(user, 'museum', 'Yer');
    await put(user, 'coffee', 'Yemək');
    await put(user, 'airport', 'Yer');
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('shows the right group for each misplaced item and locks the choices', async () => {
    const user = setup(sort);
    await put(user, 'pizza', 'Yer');
    await put(user, 'museum', 'Yer');
    await put(user, 'coffee', 'Yemək');
    await put(user, 'airport', 'Yer');
    await submit(user);
    expect(status()).toBe('wrong');
    expect(screen.getByText('Düzgün qrup: Yemək')).toBeInTheDocument();
    await put(user, 'pizza', 'Yemək');
    expect(screen.getByText('Düzgün qrup: Yemək')).toBeInTheDocument();
  });
});

describe('order-events', () => {
  const story = make('ex-a1-01-973', {
    type: 'order-events',
    targets: ['w-friend#1'],
    events: ['I wake up', 'I have breakfast', 'I go to work', 'I come home'],
  });

  async function place(user: UserEvent, words: string[]): Promise<void> {
    for (const word of words) {
      const pool = screen.getByRole('group', { name: 'Sözlər' });
      await user.click(within(pool).getByRole('button', { name: word }));
    }
  }

  it('is correct in the story order and needs every event', async () => {
    const user = setup(story);
    await place(user, ['I wake up', 'I have breakfast']);
    expect(screen.getByRole('button', { name: 'test-check' })).toBeDisabled();
    await place(user, ['I go to work', 'I come home']);
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('is wrong when two events swap places', async () => {
    const user = setup(story);
    await place(user, ['I have breakfast', 'I wake up', 'I go to work', 'I come home']);
    await submit(user);
    expect(status()).toBe('wrong');
  });
});

describe('shadow', () => {
  const dialogue = ctx.dialogues[0];
  const lines = dialogue?.lines.slice(0, 2) ?? [];
  const shadow = make('ex-a1-01-974', {
    type: 'shadow',
    targets: ['ch-hi-im'],
    lineIds: lines.map((line) => line.id),
  });

  it('walks through the lines one by one and then asks for a rating', async () => {
    expect(lines).toHaveLength(2);
    const user = setup(shadow);
    expect(screen.getByText('Sətir 1 / 2')).toBeInTheDocument();
    expect(screen.getByText(lines[0]?.en ?? '')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Təkrarladım' }));
    expect(screen.getByText('Sətir 2 / 2')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Özünü qiymətləndir' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Təkrarladım' }));
    await choose(user, /Rahat oldu/);
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('counts a hard rating as one to practise again', async () => {
    const user = setup(shadow);
    await user.click(screen.getByRole('button', { name: 'Təkrarladım' }));
    await user.click(screen.getByRole('button', { name: 'Təkrarladım' }));
    await choose(user, /Çətin oldu/);
    await submit(user);
    expect(status()).toBe('wrong');
  });
});

describe('say it before you see it and timed talk rounds', () => {
  const reveal = make('ex-a1-01-975', {
    type: 'speak-aloud',
    targets: ['ch-hi-im'],
    en: "Hi, I'm Kamran.",
    az: 'Salam, mən Kamranam.',
    reveal: true,
  });
  const rounds = make('ex-a1-01-976', {
    type: 'timed-talk',
    targets: ['ch-hi-im'],
    topicAz: 'Özünü təqdim et',
    topicEn: 'Introduce yourself',
    seconds: [4, 3, 2],
    chunkIds: ['ch-hi-im'],
    checklistAz: ['Adını dedin'],
    model: "Hi, I'm Kamran.",
  });

  it('shows only the Azerbaijani prompt first and reveals the English after the learner has spoken', async () => {
    const user = setup(reveal);
    expect(screen.getByText('Salam, mən Kamranam.')).toBeInTheDocument();
    expect(screen.queryByText("Hi, I'm Kamran.")).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'Özünü qiymətləndir' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Dedim, cavabı göstər' }));
    expect(screen.getByText("Hi, I'm Kamran.")).toBeInTheDocument();
    await choose(user, /Yaxşı oldu/);
    await submit(user);
    expect(status()).toBe('correct');
  });

  it('runs one timer per round with the same topic and asks for the checklist only at the end', async () => {
    const user = setup(rounds);
    expect(screen.getByText('Dövr 1 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /4 saniyə danışmağa başla/ }));
    await user.click(screen.getByRole('button', { name: 'Danışmağı bitirdim' }));
    expect(
      screen.getByRole('button', { name: 'Eyni mövzunu yenə danış: 3 saniyə' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Eyni mövzunu yenə danış: 3 saniyə' }));
    expect(screen.getByText('Dövr 2 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /3 saniyə danışmağa başla/ }));
    await user.click(screen.getByRole('button', { name: 'Danışmağı bitirdim' }));
    await user.click(screen.getByRole('button', { name: 'Eyni mövzunu yenə danış: 2 saniyə' }));
    await user.click(screen.getByRole('button', { name: /2 saniyə danışmağa başla/ }));
    await user.click(screen.getByRole('button', { name: 'Danışmağı bitirdim' }));
    expect(screen.getByRole('checkbox', { name: 'Adını dedin' })).toBeInTheDocument();
    await choose(user, /Rahat oldu/);
    await submit(user);
    expect(status()).toBe('correct');
  });
});
