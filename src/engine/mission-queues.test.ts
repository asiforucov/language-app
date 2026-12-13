import { describe, expect, it } from 'vitest';
import {
  blockDone,
  buildInputQueue,
  buildOutputQueue,
  checkpointRoom,
  chooseGame,
  dialogueMinutes,
  dueCheckpointLevel,
  emptyEvidence,
  finishedLevels,
  finishedRecently,
  itemDone,
  pickByDate,
  plannedOf,
  storyMinutes,
  type ContentItem,
  type Evidence,
  type Planned,
  type QueueContent,
  type QueueMemory,
} from './mission-queues';
import { buildMission, type MissionInput } from './session-builder';
import type { CefrLevel } from './taxonomy';

const DATE = '2026-12-10';

function item(id: string, minutes = 6): ContentItem {
  return { id, title: `Title ${id}`, minutes };
}

function content(patch: Partial<QueueContent> = {}): QueueContent {
  return {
    stories: [item('st-a1-01'), item('st-a1-02')],
    readings: [],
    dialogues: [item('dl-a1-01-1'), item('dl-a1-01-2')],
    roleplays: [item('dl-a1-01-1'), item('dl-a1-01-2')],
    writing: [item('ex-a1-01-034'), item('t-email')],
    drills: ['ls-dictation', 'ls-numbers', 'ls-pairs'],
    sayIt: true,
    timedTalk: true,
    ...patch,
  };
}

function evidence(patch: Partial<Evidence> = {}): Evidence {
  return { ...emptyEvidence(DATE), ...patch };
}

const NOTHING: Planned = { ids: new Set(), kinds: new Set() };

function memory(patch: Partial<QueueMemory> = {}): QueueMemory {
  return { ever: evidence(), today: evidence(), yesterday: NOTHING, ...patch };
}

function idsOf(items: readonly { id: string }[]): string[] {
  return items.map((entry) => entry.id);
}

describe('what counts as done', () => {
  it('reads a story from the xp ledger, a dialogue and a role-play from the lab attempts', () => {
    const seen = evidence({
      xpSources: new Set(['story:st-a1-01']),
      exerciseIds: ['lab-episode-dl-a1-01-1-episode-k3', 'lab-roleplay-dl-a1-01-2-roleplay-k4'],
    });
    expect(itemDone({ id: 'st-a1-01', kind: 'story' }, seen)).toBe(true);
    expect(itemDone({ id: 'st-a1-02', kind: 'story' }, seen)).toBe(false);
    expect(itemDone({ id: 'dl-a1-01-1', kind: 'dialogue' }, seen)).toBe(true);
    expect(itemDone({ id: 'dl-a1-01-2', kind: 'dialogue' }, seen)).toBe(false);
    expect(itemDone({ id: 'dl-a1-01-2', kind: 'roleplay' }, seen)).toBe(true);
    expect(itemDone({ id: 'dl-a1-01-1', kind: 'roleplay' }, seen)).toBe(false);
  });

  it('does not mix up a dialogue with another whose id starts the same way', () => {
    const seen = evidence({ exerciseIds: ['lab-episode-dl-a1-01-12-episode-k3'] });
    expect(itemDone({ id: 'dl-a1-01-1', kind: 'dialogue' }, seen)).toBe(false);
    expect(itemDone({ id: 'dl-a1-01-12', kind: 'dialogue' }, seen)).toBe(true);
  });

  it('recognises the drills, say-it, timed talk, readings and writing tasks', () => {
    const seen = evidence({
      xpSources: new Set(['reading:rd-a1-x']),
      exerciseIds: ['lab-dictation-sentence-dictation-k1-1', 'lab-say-say-k2-1', 'ex-a1-01-034'],
      exerciseTypes: new Set(['timed-talk']),
    });
    expect(itemDone({ id: 'ls-dictation', kind: 'listening' }, seen)).toBe(true);
    expect(itemDone({ id: 'ls-numbers', kind: 'listening' }, seen)).toBe(false);
    expect(itemDone({ id: 'say-it', kind: 'say-it' }, seen)).toBe(true);
    expect(itemDone({ id: 'timed-talk', kind: 'timed-talk' }, seen)).toBe(true);
    expect(itemDone({ id: 'rd-a1-x', kind: 'reading' }, seen)).toBe(true);
    expect(itemDone({ id: 'ex-a1-01-034', kind: 'writing' }, seen)).toBe(true);
    expect(itemDone({ id: 't-email', kind: 'writing' }, seen)).toBe(false);
    expect(itemDone({ id: 'ls-pairs', kind: 'listening' }, emptyEvidence(DATE))).toBe(false);
  });

  it('ticks blocks of every new kind from the evidence of the day', () => {
    const seen = evidence({
      xpSources: new Set(['game:speed:2026-12-10']),
      stamped: new Set<CefrLevel>(['A0']),
      reflected: true,
    });
    expect(blockDone({ kind: 'game', gameId: 'speed' }, seen)).toBe(true);
    expect(blockDone({ kind: 'game', gameId: 'hunt' }, seen)).toBe(false);
    expect(blockDone({ kind: 'checkpoint', level: 'A0' }, seen)).toBe(true);
    expect(blockDone({ kind: 'checkpoint', level: 'A1' }, seen)).toBe(false);
    expect(blockDone({ kind: 'reflection' }, seen)).toBe(true);
    expect(blockDone({ kind: 'reflection' }, emptyEvidence(DATE))).toBe(false);
    expect(
      blockDone(
        {
          kind: 'input',
          item: { id: 'st-a1-01', kind: 'story', minutes: 8, done: false },
        },
        evidence({ xpSources: new Set(['story:st-a1-01']) }),
      ),
    ).toBe(true);
    expect(blockDone({ kind: 'review', cardIds: [], rounds: 1 }, seen)).toBe(false);
  });

  it('does not count an xp row of another day as a game played today', () => {
    const seen = evidence({ xpSources: new Set(['game:speed:2026-12-09']) });
    expect(blockDone({ kind: 'game', gameId: 'speed' }, seen)).toBe(false);
  });
});

describe('picking by date', () => {
  it('is the same on the same date, may differ on other dates and is empty-safe', () => {
    const items = Array.from({ length: 12 }, (_, index) => `item-${index}`);
    expect(pickByDate(items, DATE, 'x')).toBe(pickByDate(items, DATE, 'x'));
    const picks = new Set(
      Array.from({ length: 12 }, (_, day) =>
        pickByDate(items, `2026-12-${String(day + 1).padStart(2, '0')}`, 'x'),
      ),
    );
    expect(picks.size).toBeGreaterThan(1);
    expect(pickByDate([], DATE, 'x')).toBeNull();
  });
});

describe('the input queue', () => {
  it('offers one candidate per kind: a dialogue, a drill and the newest story', () => {
    const queue = buildInputQueue(content(), memory(), DATE, 'normal');
    expect(queue.map((entry) => entry.kind).sort()).toEqual(['dialogue', 'listening', 'story']);
    expect(queue.find((entry) => entry.kind === 'story')?.id).toBe('st-a1-02');
    expect(queue.every((entry) => !entry.done)).toBe(true);
    expect(queue.find((entry) => entry.kind === 'dialogue')?.title).toMatch(/^Title dl-a1-01/);
  });

  it('skips what the learner already finished and keeps working when only drills are left', () => {
    const queue = buildInputQueue(
      content(),
      memory({
        ever: evidence({
          xpSources: new Set(['story:st-a1-01', 'story:st-a1-02']),
          exerciseIds: ['lab-episode-dl-a1-01-1-episode-a', 'lab-episode-dl-a1-01-2-episode-b'],
        }),
      }),
      DATE,
      'normal',
    );
    expect(queue.map((entry) => entry.kind)).toEqual(['listening']);
  });

  it('does not offer a drill again on the day it was done, but does offer the others', () => {
    const queue = buildInputQueue(
      content({ dialogues: [], stories: [] }),
      memory({ today: evidence({ exerciseIds: ['lab-numbers-price-numbers-k-1'] }) }),
      DATE,
      'normal',
    );
    expect(queue).toHaveLength(1);
    expect(queue[0]?.id).not.toBe('ls-numbers');
  });

  it('rotates the kind: after a dialogue day the day brings a drill, and the other way round', () => {
    const afterDialogue = buildInputQueue(
      content({ stories: [] }),
      memory({ yesterday: { ids: new Set(['dl-a1-01-1']), kinds: new Set(['dialogue']) } }),
      DATE,
      'normal',
    );
    expect(afterDialogue.map((entry) => entry.kind)).toEqual(['listening']);
    const afterDrill = buildInputQueue(
      content({ stories: [] }),
      memory({ yesterday: { ids: new Set(['ls-pairs']), kinds: new Set(['listening']) } }),
      DATE,
      'normal',
    );
    expect(afterDrill.map((entry) => entry.kind)).toEqual(['dialogue']);
  });

  it('repeats a kind rather than leave the day without input', () => {
    const queue = buildInputQueue(
      content({ stories: [], dialogues: [] }),
      memory({ yesterday: { ids: new Set(['ls-pairs']), kinds: new Set(['listening']) } }),
      DATE,
      'normal',
    );
    expect(queue).toHaveLength(1);
    expect(queue[0]?.id).not.toBe('ls-pairs');
    const onlyOne = buildInputQueue(
      content({ stories: [], dialogues: [], drills: ['ls-pairs'] }),
      memory({ yesterday: { ids: new Set(['ls-pairs']), kinds: new Set(['listening']) } }),
      DATE,
      'normal',
    );
    expect(idsOf(onlyOne)).toEqual(['ls-pairs']);
  });

  it('turns the rest day into a longer read when a story or reading is open', () => {
    const queue = buildInputQueue(
      content({ readings: [item('rd-a1-x', 8)] }),
      memory(),
      DATE,
      'weekly',
    );
    expect(queue.map((entry) => entry.kind).sort()).toEqual(['reading', 'story']);
    const noStory = buildInputQueue(content({ stories: [] }), memory(), DATE, 'weekly');
    expect(noStory.map((entry) => entry.kind).sort()).toEqual(['dialogue', 'listening']);
  });

  it('handles an empty library', () => {
    const empty = content({
      stories: [],
      readings: [],
      dialogues: [],
      roleplays: [],
      writing: [],
      drills: [],
      sayIt: false,
      timedTalk: false,
    });
    expect(buildInputQueue(empty, memory(), DATE, 'normal')).toEqual([]);
    expect(buildOutputQueue(empty, memory(), DATE)).toEqual([]);
  });

  it('is the same for the same inputs', () => {
    expect(buildInputQueue(content(), memory(), DATE, 'normal')).toEqual(
      buildInputQueue(content(), memory(), DATE, 'normal'),
    );
  });
});

describe('the output queue', () => {
  it('offers one task of every kind, so the kinds take turns instead of the longest list winning', () => {
    const queue = buildOutputQueue(
      content({
        writing: [item('w1'), item('w2'), item('w3'), item('w4'), item('w5'), item('w6')],
      }),
      memory(),
      DATE,
    );
    expect(queue.map((task) => task.kind).sort()).toEqual([
      'roleplay',
      'say-it',
      'timed-talk',
      'writing',
    ]);
  });

  it('does not repeat yesterday kind while another is possible', () => {
    const queue = buildOutputQueue(
      content(),
      memory({ yesterday: { ids: new Set(['dl-a1-01-1']), kinds: new Set(['roleplay']) } }),
      DATE,
    );
    expect(queue.map((task) => task.kind)).not.toContain('roleplay');
    expect(queue.length).toBeGreaterThan(0);
  });

  it('skips a writing task that was written and a role-play that was played', () => {
    const queue = buildOutputQueue(
      content({ roleplays: [item('dl-a1-01-1')], writing: [item('ex-a1-01-034')] }),
      memory({
        ever: evidence({
          exerciseIds: ['ex-a1-01-034', 'lab-roleplay-dl-a1-01-1-roleplay-q'],
        }),
      }),
      DATE,
    );
    expect(queue.map((task) => task.kind).sort()).toEqual(['say-it', 'timed-talk']);
  });

  it('leaves out say-it and timed talk once they were done today', () => {
    const queue = buildOutputQueue(
      content({ roleplays: [], writing: [] }),
      memory({
        today: evidence({
          exerciseIds: ['lab-say-say-k-1'],
          exerciseTypes: new Set(['timed-talk']),
        }),
      }),
      DATE,
    );
    expect(queue).toEqual([]);
  });

  it('has no say-it without phrases and no timed talk without a talk exercise', () => {
    const queue = buildOutputQueue(
      content({ roleplays: [], writing: [], sayIt: false, timedTalk: false }),
      memory(),
      DATE,
    );
    expect(queue).toEqual([]);
  });
});

describe('yesterday', () => {
  it('collects the ids and kinds of the planned items and the game', () => {
    const planned = plannedOf([
      {
        payload: { kind: 'input', item: { id: 'dl-1', kind: 'dialogue', minutes: 5, done: false } },
      },
      {
        payload: {
          kind: 'output',
          task: { id: 'say-it', kind: 'say-it', minutes: 5, done: false },
        },
      },
      { payload: { kind: 'game', gameId: 'hunt' } },
      { payload: { kind: 'review', cardIds: [], rounds: 1 } },
    ]);
    expect([...planned.ids].sort()).toEqual(['dl-1', 'hunt', 'say-it']);
    expect([...planned.kinds].sort()).toEqual(['dialogue', 'say-it']);
  });
});

describe('the game of the day', () => {
  const playable = ['speed', 'hunt', 'duel'];

  it('never repeats yesterday game while another one is open', () => {
    for (let day = 1; day <= 20; day += 1) {
      const date = `2026-12-${String(day).padStart(2, '0')}`;
      expect(chooseGame(playable, new Set(['speed']), date)).not.toBe('speed');
    }
  });

  it('is the same on the same date and changes over the dates', () => {
    expect(chooseGame(playable, new Set(), DATE)).toBe(chooseGame(playable, new Set(), DATE));
    const picks = new Set(
      Array.from({ length: 20 }, (_, day) =>
        chooseGame(playable, new Set(), `2026-12-${String(day + 1).padStart(2, '0')}`),
      ),
    );
    expect(picks.size).toBeGreaterThan(1);
  });

  it('plays the only open game again and returns nothing when none is open', () => {
    expect(chooseGame(['duel'], new Set(['duel']), DATE)).toBe('duel');
    expect(chooseGame([], new Set(), DATE)).toBeNull();
  });
});

describe('the level checkpoint', () => {
  const finishedA0 = [
    { level: 'A0' as const, done: true },
    { level: 'A0' as const, done: true },
  ];
  const stamped = (...levels: CefrLevel[]) => new Set<CefrLevel>(levels);

  it('is due once every unit of the level is done, it has a bank and no stamp', () => {
    expect(
      dueCheckpointLevel({
        units: [...finishedA0, { level: 'A1', done: false }],
        current: 'A1',
        stamped: stamped(),
        banks: stamped('A0'),
      }),
    ).toBe('A0');
  });

  it('is not due while a unit of the level is open, without a bank or after a pass', () => {
    const base = { current: 'A0' as const, stamped: stamped(), banks: stamped('A0') };
    expect(
      dueCheckpointLevel({ ...base, units: [...finishedA0, { level: 'A0', done: false }] }),
    ).toBeNull();
    expect(dueCheckpointLevel({ ...base, units: finishedA0, banks: stamped() })).toBeNull();
    expect(dueCheckpointLevel({ ...base, units: finishedA0, stamped: stamped('A0') })).toBeNull();
    expect(dueCheckpointLevel({ ...base, units: [] })).toBeNull();
  });

  it('asks for the older level first and forgets a level the learner has left far behind', () => {
    const units = [
      ...finishedA0,
      { level: 'A1' as const, done: true },
      { level: 'A2' as const, done: false },
    ];
    expect(finishedLevels(units, 'A1')).toEqual(['A0', 'A1']);
    expect(finishedLevels(units, 'A2')).toEqual(['A1']);
    expect(
      dueCheckpointLevel({
        units,
        current: 'A1',
        stamped: stamped('A0'),
        banks: stamped('A0', 'A1'),
      }),
    ).toBe('A1');
    expect(
      dueCheckpointLevel({ units, current: 'A1', stamped: stamped(), banks: stamped('A0', 'A1') }),
    ).toBe('A0');
  });
});

describe('when the checkpoint is welcome', () => {
  it('counts a unit finished today or yesterday in the learner time zone, not an older one', () => {
    expect(finishedRecently(['2026-12-10T08:00:00.000Z'], DATE, 'UTC')).toBe(true);
    expect(finishedRecently(['2026-12-09T23:30:00.000Z'], DATE, 'UTC')).toBe(true);
    expect(finishedRecently(['2026-12-08T23:30:00.000Z'], DATE, 'UTC')).toBe(false);
    expect(finishedRecently(['2026-12-08T23:30:00.000Z'], DATE, 'Asia/Baku')).toBe(true);
    expect(finishedRecently([], DATE, 'UTC')).toBe(false);
  });

  it('is offered after a finished unit, on the light day, or when no lesson is waiting, and otherwise stays quiet', () => {
    const base = { finishedRecently: false, dayType: 'normal' as const, lessonsLeft: true };
    expect(checkpointRoom(base)).toBe(false);
    expect(checkpointRoom({ ...base, finishedRecently: true })).toBe(true);
    expect(checkpointRoom({ ...base, dayType: 'weekly' })).toBe(true);
    expect(checkpointRoom({ ...base, lessonsLeft: false })).toBe(true);
    expect(checkpointRoom({ ...base, dayType: 'evening' })).toBe(false);
    expect(checkpointRoom({ ...base, dayType: 'catch-up' })).toBe(false);
  });
});

describe('minutes of an item', () => {
  it('follow the length of the story and of the dialogue within sensible bounds', () => {
    expect(storyMinutes(3)).toBe(5);
    expect(storyMinutes(9)).toBe(9);
    expect(storyMinutes(40)).toBe(15);
    expect(dialogueMinutes(2)).toBe(3);
    expect(dialogueMinutes(10)).toBe(6);
    expect(dialogueMinutes(30)).toBe(8);
  });
});

describe('feeding the session builder', () => {
  function input(patch: Partial<MissionInput> = {}): MissionInput {
    const mem = memory();
    return {
      date: DATE,
      goalMinutes: 60,
      level: 'A1',
      dayType: 'normal',
      strandHistory7d: { input: 100, output: 60, language: 180, fluency: 60 },
      dueCards: [],
      reviewBatch: 100,
      newCardBudget: 25,
      unit: {
        unitId: 'u-a1-02',
        levelCheckpointDue: false,
        nextLessons: [
          { id: 'l-a1-02-2', unitId: 'u-a1-02', kind: 'words', minutes: 25, started: false },
        ],
      },
      errorStats7d: {},
      inputQueue: buildInputQueue(content(), mem, DATE, 'normal'),
      outputQueue: buildOutputQueue(content(), mem, DATE),
      available: { game: true },
      gameId: 'hunt',
      ...patch,
    };
  }

  it('gives the day an input block, an output block and the chosen game', () => {
    const mission = buildMission(input());
    const kinds = mission.blocks.map((block) => block.kind);
    expect(kinds).toEqual(expect.arrayContaining(['lesson', 'input', 'output', 'game']));
    expect(mission.blocks.find((block) => block.kind === 'game')?.payload).toEqual({
      kind: 'game',
      gameId: 'hunt',
    });
    expect(mission.estimatedMinutes).toBe(60);
  });

  it('makes the rest day a longer read with no new lesson and a reflection', () => {
    const mission = buildMission(
      input({
        dayType: 'weekly',
        inputQueue: buildInputQueue(content(), memory(), DATE, 'weekly'),
      }),
    );
    const kinds = mission.blocks.map((block) => block.kind);
    expect(kinds).not.toContain('lesson');
    expect(kinds).toContain('reflection');
    const read = mission.blocks.find((block) => block.kind === 'input');
    expect(read?.payload).toMatchObject({ kind: 'input', item: { kind: 'story' } });
  });

  it('puts the level that was finished, not the level of the next unit, on the checkpoint', () => {
    const mission = buildMission(
      input({
        unit: {
          unitId: 'u-a1-01',
          levelCheckpointDue: true,
          checkpointLevel: 'A0',
          nextLessons: [
            { id: 'l-a1-01-1', unitId: 'u-a1-01', kind: 'hook', minutes: 10, started: false },
          ],
        },
        available: { game: true, checkpoint: true },
      }),
    );
    const checkpoint = mission.blocks.find((block) => block.kind === 'checkpoint');
    expect(checkpoint?.payload).toEqual({ kind: 'checkpoint', level: 'A0' });
    expect(mission.reasons).toContainEqual({ code: 'checkpoint', params: { level: 'A0' } });
  });

  it('carries the phrase of the day on the warm-up', () => {
    const mission = buildMission(
      input({
        warmupPhrase: {
          id: 'ch-repeat',
          en: 'Could you repeat that, please?',
          az: 'Təkrar edə bilərsən?',
        },
        dueCards: Array.from({ length: 8 }, (_, index) => ({
          id: `c${index}`,
          itemId: `w-${index}#1`,
          retrievability: 0.9,
          overdueDays: 1,
        })),
      }),
    );
    expect(mission.blocks[0]?.payload).toMatchObject({
      kind: 'warmup',
      phraseId: 'ch-repeat',
      phrase: { en: 'Could you repeat that, please?', az: 'Təkrar edə bilərsən?' },
    });
  });
});
