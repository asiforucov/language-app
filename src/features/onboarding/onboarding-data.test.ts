import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { loadSettings } from '@/data/settings';
import { placementResult } from '@/engine/placement';
import {
  clearPlacementSession,
  DEFAULT_DRAFT,
  finishOnboarding,
  firstLessonOf,
  gradePlacement,
  levelOfUnit,
  loadDraft,
  loadPlacementSession,
  newPlacementSession,
  nextItemOf,
  placementStateOf,
  saveDraft,
  savePlacementSession,
  type PlacementSession,
} from './onboarding-data';
import { realPlacementBank } from './placement-bank';

const bank = realPlacementBank();
const now = new Date('2026-12-10T10:00:00Z');
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`onboarding-${counter}`);
});

describe('the onboarding draft', () => {
  it('starts with the learner profile preselected and the chosen accent', async () => {
    const draft = await loadDraft(opened.db, 'uk');
    expect(draft).toEqual({ ...DEFAULT_DRAFT, accent: 'uk' });
    expect(draft.goals).toEqual(['speaking', 'work', 'travel']);
    expect(draft.interests).toContain('business');
  });

  it('keeps what was typed so a reload resumes with the same answers', async () => {
    const draft = { ...DEFAULT_DRAFT, name: 'Aysel', dailyMinutes: 45, studyTime: '21:30' };
    await saveDraft(opened.db, draft);
    expect(await loadDraft(opened.db, 'us')).toEqual(draft);
  });

  it('ignores a damaged draft and falls back to the profile of a returning learner', async () => {
    await opened.db.settings.put({
      key: 'onboardingDraft',
      value: { name: 5 },
      updatedAt: now.toISOString(),
    });
    await opened.db.profile.put({
      id: 'me',
      createdAt: now.toISOString(),
      name: 'Rauf',
      startLevel: 'A1',
      goals: ['study'],
      interests: ['music', 'weather' as 'music'],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    const draft = await loadDraft(opened.db, 'us');
    expect(draft.name).toBe('Rauf');
    expect(draft.goals).toEqual(['study']);
    expect(draft.interests).toEqual(['music']);
  });
});

describe('the placement session', () => {
  const session: PlacementSession = {
    seed: 'abc',
    answers: [
      { itemId: 'pl-a1-001', level: 'A1', section: 'vocab', correct: true, claimedKnown: true },
    ],
  };

  it('is saved, read back and cleared', async () => {
    expect(await loadPlacementSession(opened.db)).toBeNull();
    await savePlacementSession(opened.db, session, now);
    expect(await loadPlacementSession(opened.db)).toEqual(session);
    await clearPlacementSession(opened.db);
    expect(await loadPlacementSession(opened.db)).toBeNull();
  });

  it('is ignored when the stored row is damaged', async () => {
    await opened.db.lessonState.put({
      lessonId: 'placement-session',
      stepIndex: 0,
      results: [{ stepIndex: 0, session: { seed: 3 } }],
      startedAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
    expect(await loadPlacementSession(opened.db)).toBeNull();
  });

  it('rebuilds the same state and the same next item after a reload', () => {
    const seed = 'seed-1';
    let state = placementStateOf([], bank);
    if (!state) throw new Error('no state');
    const answers: PlacementSession['answers'] = [];
    for (let step = 0; step < 6; step += 1) {
      const item = nextItemOf(state, bank, seed);
      if (!item) throw new Error('bank ran out');
      const graded = gradePlacement(item, step % 2 === 0 ? { kind: 'known' } : { kind: 'unknown' });
      answers.push({ itemId: item.id, level: item.level, section: item.section, ...graded });
      const rebuilt = placementStateOf(answers, bank);
      if (!rebuilt) throw new Error('could not rebuild');
      state = rebuilt;
    }
    const again = placementStateOf(answers, bank);
    expect(again).toEqual(state);
    expect(nextItemOf(state, bank, seed)?.id).toBe(nextItemOf(again ?? state, bank, seed)?.id);
  });

  it('cannot be rebuilt when the bank no longer holds an answered item', () => {
    expect(
      placementStateOf([{ ...session.answers[0], itemId: 'pl-a1-999' }] as never, bank),
    ).toBeNull();
  });
});

describe('grading a placement answer', () => {
  const find = (section: string) => {
    const item = bank.find((candidate) => candidate.section === section);
    if (!item) throw new Error(`no ${section} item`);
    return item;
  };

  it('counts a claimed real word as right and a claimed made-up word as a false alarm', () => {
    expect(gradePlacement(find('vocab'), { kind: 'known' })).toEqual({
      correct: true,
      claimedKnown: true,
    });
    expect(gradePlacement(find('vocab'), { kind: 'unknown' })).toEqual({
      correct: false,
      claimedKnown: false,
    });
    expect(gradePlacement(find('pseudo'), { kind: 'known' })).toEqual({
      correct: false,
      claimedKnown: true,
    });
    expect(gradePlacement(find('pseudo'), { kind: 'unknown' })).toEqual({
      correct: true,
      claimedKnown: false,
    });
  });

  it('checks the other sections against the answer and treats "I do not know" as a miss', () => {
    const grammar = find('grammar');
    if (grammar.exercise.type !== 'cloze-choice') throw new Error('unexpected type');
    const right = grammar.exercise.answer;
    expect(
      gradePlacement(grammar, { kind: 'answer', response: { kind: 'choice', index: right } }),
    ).toEqual({ correct: true, claimedKnown: null });
    expect(
      gradePlacement(grammar, {
        kind: 'answer',
        response: { kind: 'choice', index: (right + 1) % grammar.exercise.options.length },
      }),
    ).toEqual({ correct: false, claimedKnown: null });
    expect(gradePlacement(grammar, { kind: 'unknown' })).toEqual({
      correct: false,
      claimedKnown: null,
    });
  });

  it('a learner who knows everything lands high and one who knows nothing lands at A0', () => {
    const play = (known: boolean) => {
      let state = placementStateOf([], bank);
      if (!state) throw new Error('no state');
      const answers: PlacementSession['answers'] = [];
      for (let guard = 0; guard < 20 && !state.done; guard += 1) {
        const item = nextItemOf(state, bank, 'x');
        if (!item) break;
        const exercise = item.exercise;
        const response =
          item.section === 'vocab' || item.section === 'pseudo'
            ? known && item.section === 'vocab'
              ? ({ kind: 'known' } as const)
              : ({ kind: 'unknown' } as const)
            : known && 'answer' in exercise && typeof exercise.answer === 'number'
              ? ({
                  kind: 'answer',
                  response: { kind: 'choice', index: exercise.answer },
                } as const)
              : ({ kind: 'unknown' } as const);
        answers.push({
          itemId: item.id,
          level: item.level,
          section: item.section,
          ...gradePlacement(item, response),
        });
        const rebuilt = placementStateOf(answers, bank);
        if (!rebuilt) throw new Error('could not rebuild');
        state = rebuilt;
      }
      return placementResult(state);
    };
    expect(play(true).level).toBe('A2');
    expect(play(false).level).toBe('A0');
  });
});

describe('finishing onboarding', () => {
  it('writes the profile, the settings and the start unit and clears the temporary rows', async () => {
    await saveDraft(opened.db, DEFAULT_DRAFT);
    await savePlacementSession(opened.db, { seed: 's', answers: [] }, now);
    await finishOnboarding(
      opened.db,
      {
        draft: { ...DEFAULT_DRAFT, name: ' Aysel ', dailyMinutes: 90, studyTime: '07:30' },
        level: 'A1',
        startUnitId: 'u-a1-01',
      },
      now,
    );
    const profile = await opened.db.profile.get('me');
    expect(profile).toMatchObject({
      name: 'Aysel',
      startLevel: 'A1',
      startUnitId: 'u-a1-01',
      dailyMinutes: 90,
      onboardingDone: true,
    });
    const settings = await loadSettings(opened.db);
    expect(settings.dailyMinutes).toBe(90);
    expect(settings.reminderTime).toBe('07:30');
    expect(await opened.db.settings.get('onboardingDraft')).toBeUndefined();
    expect(await loadPlacementSession(opened.db)).toBeNull();
  });

  it('keeps the creation date and every bit of progress when it is run again', async () => {
    await finishOnboarding(
      opened.db,
      { draft: DEFAULT_DRAFT, level: 'A0', startUnitId: 'u-a0-01' },
      now,
    );
    await opened.db.unitProgress.put({
      unitId: 'u-a0-01',
      lessonsDone: ['l-a0-01-1'],
      unlocked: true,
    });
    const later = new Date('2026-12-20T10:00:00Z');
    await finishOnboarding(
      opened.db,
      { draft: { ...DEFAULT_DRAFT, studyTime: '' }, level: 'A1', startUnitId: 'u-a1-01' },
      later,
    );
    expect((await opened.db.profile.get('me'))?.createdAt).toBe(now.toISOString());
    expect((await opened.db.profile.get('me'))?.startUnitId).toBe('u-a1-01');
    expect((await opened.db.unitProgress.get('u-a0-01'))?.lessonsDone).toEqual(['l-a0-01-1']);
    expect((await loadSettings(opened.db)).reminderTime).toBeNull();
  });

  it('remembers when and at which level a level check ended, apart from the level of the start unit', async () => {
    await finishOnboarding(
      opened.db,
      { draft: DEFAULT_DRAFT, level: 'A1', startUnitId: 'u-a1-03', checkedLevel: 'A2' },
      now,
    );
    expect((await opened.db.profile.get('me'))?.levelCheck).toEqual({
      at: now.toISOString(),
      level: 'A2',
    });
    expect((await opened.db.profile.get('me'))?.startLevel).toBe('A1');
  });

  it('records no check when the learner started from zero and keeps an earlier one when run again', async () => {
    await finishOnboarding(
      opened.db,
      { draft: DEFAULT_DRAFT, level: 'A0', startUnitId: 'u-a0-01' },
      now,
    );
    expect((await opened.db.profile.get('me'))?.levelCheck).toBeUndefined();
    await finishOnboarding(
      opened.db,
      { draft: DEFAULT_DRAFT, level: 'A1', startUnitId: 'u-a1-01', checkedLevel: 'A1' },
      now,
    );
    const later = new Date('2026-12-20T10:00:00Z');
    await finishOnboarding(
      opened.db,
      { draft: DEFAULT_DRAFT, level: 'A0', startUnitId: 'u-a0-01' },
      later,
    );
    expect((await opened.db.profile.get('me'))?.levelCheck).toEqual({
      at: now.toISOString(),
      level: 'A1',
    });
  });

  it('opens the first lesson of the start unit', () => {
    expect(firstLessonOf('u-a0-01')).toBe('l-a0-01-1');
    expect(firstLessonOf('u-a1-04')).toBe('l-a1-04-1');
  });
});

describe('small helpers of the flow', () => {
  it('finds the level of a unit and falls back to A0 for an unknown one', () => {
    const units = [
      { id: 'u-a0-01', level: 'A0' },
      { id: 'u-a1-01', level: 'A1' },
    ];
    expect(levelOfUnit(units, 'u-a1-01')).toBe('A1');
    expect(levelOfUnit(units, 'u-zz-99')).toBe('A0');
    expect(levelOfUnit([{ id: 'u-x-01', level: 'Z9' }], 'u-x-01')).toBe('A0');
  });

  it('starts a new placement session with no answers and a fresh seed', () => {
    const first = newPlacementSession();
    expect(first.answers).toEqual([]);
    expect(first.seed).not.toBe('');
    expect(newPlacementSession().seed).not.toBe(first.seed);
  });
});
