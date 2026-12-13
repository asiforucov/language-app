import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { openDatabase } from '@/data/db';
import { minimalPairSetSchema } from '@/data/schemas';
import { emptyEvidence, itemDone, LISTENING_DRILLS } from '@/engine/mission-queues';
import type { InputItem, OutputTask } from '@/engine/session-builder';
import { z } from '@/lib/zod';
import { stubContent } from '@/test/content-stub';
import { goldenContext } from '@/test/golden';
import { buildPractice } from '../labs/builders';
import { loadLabTexts, type LabTexts } from '../labs/lab-data';
import { inputHref, outputHref } from './block-links';

const golden = goldenContext();
let texts: LabTexts;

beforeAll(async () => {
  const opened = await openDatabase('today-lab-ids');
  await opened.db.unitProgress.put({
    unitId: golden.unit.id,
    lessonsDone: golden.unit.lessons.map((lesson) => lesson.id),
    unlocked: true,
    completedAt: '2026-12-01T10:00:00.000Z',
  });
  const pairs = z
    .array(minimalPairSetSchema)
    .parse(
      JSON.parse(
        readFileSync(
          join(process.cwd(), 'tests', 'fixtures', 'golden-content', 'minimal-pairs.json'),
          'utf8',
        ),
      ),
    );
  texts = await loadLabTexts(opened.db, {
    ...stubContent(),
    minimalPairs: () => Promise.resolve(pairs),
  });
});

function route(href: string): { lab: string; tool: string; kind: string | null } {
  const url = new URL(href, 'https://narenglish.test');
  const [, , lab = '', tool = ''] = url.pathname.split('/');
  return { lab, tool, kind: url.searchParams.get('kind') };
}

function practiceOf(href: string) {
  const { lab, tool, kind } = route(href);
  return buildPractice(lab, tool, kind, texts, `${tool}-k7`);
}

function inputItem(id: string, kind: InputItem['kind']): InputItem {
  return { id, kind, minutes: 5, done: false };
}

function outputTask(id: string, kind: OutputTask['kind']): OutputTask {
  return { id, kind, minutes: 5, done: false };
}

describe('the lab sessions the plan sends the learner to', () => {
  it('open on real material for every dialogue and drill', () => {
    for (const dialogue of golden.dialogues) {
      const built = practiceOf(inputHref(inputItem(dialogue.id, 'dialogue')));
      expect(built?.exercises.length).toBeGreaterThan(0);
    }
    for (const id of LISTENING_DRILLS) {
      expect(practiceOf(inputHref(inputItem(id, 'listening')))?.exercises.length).toBeGreaterThan(
        0,
      );
    }
  });

  it('open on real material for the role-play, say-it and timed talk', () => {
    for (const dialogue of golden.dialogues) {
      const built = practiceOf(outputHref(outputTask(dialogue.id, 'roleplay')));
      expect(built?.exercises.length).toBeGreaterThan(0);
    }
    expect(
      practiceOf(outputHref(outputTask('say-it', 'say-it')))?.exercises.length,
    ).toBeGreaterThan(0);
    expect(
      practiceOf(outputHref(outputTask('timed-talk', 'timed-talk')))?.exercises.length,
    ).toBeGreaterThan(0);
  });

  it('write exercise ids that the evidence rules recognise as that very item', () => {
    const [first, second] = golden.dialogues;
    if (!first || !second) throw new Error('the golden unit needs two dialogues');
    const ids = (href: string) => (practiceOf(href)?.exercises ?? []).map((entry) => entry.id);
    const done = (item: InputItem | OutputTask, href: string) =>
      itemDone(item, { ...emptyEvidence('2026-12-10'), exerciseIds: ids(href) });

    const episode = inputHref(inputItem(first.id, 'dialogue'));
    expect(done(inputItem(first.id, 'dialogue'), episode)).toBe(true);
    expect(done(inputItem(second.id, 'dialogue'), episode)).toBe(false);
    const roleplay = outputHref(outputTask(first.id, 'roleplay'));
    expect(done(outputTask(first.id, 'roleplay'), roleplay)).toBe(true);
    expect(done(outputTask(second.id, 'roleplay'), roleplay)).toBe(false);
    expect(done(outputTask('say-it', 'say-it'), outputHref(outputTask('say-it', 'say-it')))).toBe(
      true,
    );
    for (const id of LISTENING_DRILLS) {
      const href = inputHref(inputItem(id, 'listening'));
      expect(done(inputItem(id, 'listening'), href)).toBe(true);
      const others = LISTENING_DRILLS.filter((other) => other !== id);
      for (const other of others) expect(done(inputItem(other, 'listening'), href)).toBe(false);
    }
  });
});
