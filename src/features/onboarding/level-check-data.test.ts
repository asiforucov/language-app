import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useShellStore } from '@/app/shell-store';
import type { UnitSummary } from '@/data/content-types';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import type { Profile } from '@/data/schemas';
import { dueWordCard } from '../review/review-fixtures';
import { applyLevelCheck, loadPosition, moveOf, proposedUnit } from './level-check-data';
import { loadPlacementSession, savePlacementSession } from './onboarding-data';

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

const IDS = ['u-a0-01', 'u-a0-02', 'u-a1-01', 'u-a1-02', 'u-a1-03'];

function summary(id: string): UnitSummary {
  return {
    id,
    level: id.slice(2, 4).toUpperCase(),
    order: Number(id.slice(-2)),
    titleAz: id,
    titleEn: id,
    canDoAz: '',
    canDoEn: '',
    themes: [],
    estimatedMinutes: 240,
    wordCount: 20,
    chunkCount: 10,
    exerciseCount: 30,
    hasStory: true,
  };
}

const summaries = IDS.map(summary);
const now = new Date('2026-12-10T10:00:00Z');
const PROFILE: Profile = {
  id: 'me',
  createdAt: '2026-11-01T10:00:00.000Z',
  startLevel: 'A0',
  startUnitId: 'u-a0-01',
  goals: ['work'],
  interests: ['music'],
  dailyMinutes: 60,
  onboardingDone: true,
};
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`level-check-${counter}`);
  useShellStore.setState({ level: 'A0' });
  await opened.db.profile.put(PROFILE);
});

async function finish(...unitIds: string[]) {
  for (const unitId of unitIds) {
    await opened.db.unitProgress.put({
      unitId,
      lessonsDone: [`l-${unitId.slice(2)}-1`],
      unlocked: true,
      completedAt: '2026-12-01T10:00:00.000Z',
    });
  }
}

describe('where a result sends the learner', () => {
  it('says forward, back or stay by the order of the course', () => {
    expect(moveOf(IDS, 'u-a1-01', 'u-a1-03')).toBe('forward');
    expect(moveOf(IDS, 'u-a1-02', 'u-a0-01')).toBe('back');
    expect(moveOf(IDS, 'u-a1-02', 'u-a1-02')).toBe('stay');
    expect(moveOf(IDS, 'u-a1-02', 'u-zz-99')).toBe('stay');
    expect(moveOf(IDS, 'u-zz-99', 'u-a1-02')).toBe('stay');
  });

  it('proposes the first unit of a higher level and never proposes going back', () => {
    expect(proposedUnit('A1', IDS, 'u-a0-02')).toBe('u-a1-01');
    expect(proposedUnit('A1', IDS, 'u-a1-02')).toBe('u-a1-02');
    expect(proposedUnit('A0', IDS, 'u-a1-02')).toBe('u-a1-02');
  });

  it('proposes the last ready unit when the level has no units yet, but only when that is ahead', () => {
    expect(proposedUnit('A2', IDS, 'u-a1-01')).toBe('u-a1-03');
    expect(proposedUnit('A2', IDS, 'u-a1-03')).toBe('u-a1-03');
    expect(proposedUnit('B1', IDS, 'u-a0-02')).toBe('u-a1-03');
  });
});

describe('the place the learner is at', () => {
  it('is the first unfinished unit from the start unit', async () => {
    await finish('u-a0-01', 'u-a0-02');
    expect(await loadPosition(opened.db, summaries)).toBe('u-a1-01');
  });

  it('is the last unit when the whole course is finished and nothing when there is no course', async () => {
    await finish(...IDS);
    expect(await loadPosition(opened.db, summaries)).toBe('u-a1-03');
    expect(await loadPosition(opened.db, [])).toBeNull();
  });
});

describe('applying a level check', () => {
  it('moves the start forward, remembers the check and keeps every bit of progress', async () => {
    await finish('u-a0-01', 'u-a0-02');
    await opened.db.cards.put(dueWordCard('w-door#1', now, 1));
    await opened.db.xpLedger.add({
      date: '2026-12-09',
      ts: '2026-12-09T10:00:00.000Z',
      source: 'lesson:l-a0-01-1',
      amount: 10,
    });
    await savePlacementSession(opened.db, { seed: 's', answers: [] }, now);
    const progressBefore = await opened.db.unitProgress.toArray();
    const cardsBefore = await opened.db.cards.toArray();
    const xpBefore = await opened.db.xpLedger.toArray();

    await applyLevelCheck(
      opened.db,
      { checked: 'A2', move: { unitId: 'u-a1-03', level: 'A1' } },
      now,
    );

    expect(await opened.db.profile.get('me')).toMatchObject({
      startLevel: 'A1',
      startUnitId: 'u-a1-03',
      goals: ['work'],
      interests: ['music'],
      createdAt: '2026-11-01T10:00:00.000Z',
      levelCheck: { at: now.toISOString(), level: 'A2' },
    });
    expect(await opened.db.unitProgress.toArray()).toEqual(progressBefore);
    expect(await opened.db.cards.toArray()).toEqual(cardsBefore);
    expect(await opened.db.xpLedger.toArray()).toEqual(xpBefore);
    expect(await loadPlacementSession(opened.db)).toBeNull();
    expect(useShellStore.getState().level).toBe('A1');
  });

  it('records the check without moving when the learner stays', async () => {
    await applyLevelCheck(opened.db, { checked: 'A0', move: null }, now);
    expect(await opened.db.profile.get('me')).toMatchObject({
      startLevel: 'A0',
      startUnitId: 'u-a0-01',
      levelCheck: { at: now.toISOString(), level: 'A0' },
    });
  });

  it('can move the start back without deleting what was finished after it', async () => {
    await finish('u-a0-01', 'u-a0-02', 'u-a1-01');
    await opened.db.profile.put({ ...PROFILE, startLevel: 'A1', startUnitId: 'u-a1-02' });
    await applyLevelCheck(
      opened.db,
      { checked: 'A0', move: { unitId: 'u-a0-01', level: 'A0' } },
      now,
    );
    expect((await opened.db.profile.get('me'))?.startUnitId).toBe('u-a0-01');
    expect((await opened.db.unitProgress.toArray()).map((row) => row.unitId).sort()).toEqual([
      'u-a0-01',
      'u-a0-02',
      'u-a1-01',
    ]);
  });

  it('replans today when nothing in the plan was touched and leaves a plan in progress alone', async () => {
    const plan = (status: string) => ({
      date: '2026-12-10',
      blocks: [
        { kind: 'lesson', status: 'todo' },
        { kind: 'review', status },
      ],
    });
    await opened.db.missions.put(plan('todo'));
    await applyLevelCheck(
      opened.db,
      { checked: 'A1', move: { unitId: 'u-a1-01', level: 'A1' } },
      now,
    );
    expect(await opened.db.missions.get('2026-12-10')).toBeUndefined();

    await opened.db.missions.put(plan('done'));
    await applyLevelCheck(
      opened.db,
      { checked: 'A1', move: { unitId: 'u-a1-02', level: 'A1' } },
      now,
    );
    expect(await opened.db.missions.get('2026-12-10')).toBeDefined();

    await opened.db.missions.put(plan('todo'));
    await applyLevelCheck(opened.db, { checked: 'A1', move: null }, now);
    expect(await opened.db.missions.get('2026-12-10')).toBeDefined();
  });

  it('refuses to run before onboarding is finished', async () => {
    await opened.db.profile.delete('me');
    await expect(applyLevelCheck(opened.db, { checked: 'A1', move: null }, now)).rejects.toThrow(
      /onboarding/,
    );
  });
});
