import type { ContentLoader } from '@/data/content-loader';
import type { UnitSummary } from '@/data/content-types';
import type { NarDb } from '@/data/db';
import type { Resource, UnitBundle, UnitProgress } from '@/data/schemas';
import type { DateKey } from '@/engine/dates';
import { preferFitting } from '@/engine/interests';
import { pickByDate } from '@/engine/mission-queues';
import { hoursDone, hoursPerDay, levelForecast } from '@/engine/stats';
import type { CefrLevel } from '@/engine/taxonomy';
import { linkOf } from '../media/media-data';
import { courseOrder, storyOpen } from './course-position';
import { realEnglishFor, type RealEnglish } from './real-english';

export type SideLoader = Pick<ContentLoader, 'unit' | 'stories' | 'resources'>;

export interface SideStory {
  id: string;
  titleAz: string;
  titleEn: string;
  episode: number;
}

export interface SideMedia {
  id: string;
  title: string;
  type: Resource['type'];
  creator?: string;
  minutes?: number;
  href: string;
}

export interface SidePace {
  next: CefrLevel;
  date: DateKey;
  hoursLeft: number;
  perDayMinutes: number;
}

export interface TodaySide {
  story: SideStory | null;
  media: SideMedia | null;
  pace: SidePace | null;
  idea: RealEnglish | null;
}

export interface SideContext {
  date: DateKey;
  level: CefrLevel;
  units: readonly UnitSummary[];
  progress: ReadonlyMap<string, UnitProgress>;
  current: UnitBundle | null;
  themes: ReadonlySet<string>;
}

async function quietly<T>(work: () => Promise<T | null>): Promise<T | null> {
  try {
    return await work();
  } catch {
    return null;
  }
}

async function continueStory(
  db: NarDb,
  loader: SideLoader,
  context: SideContext,
): Promise<SideStory | null> {
  const finished = courseOrder(context.units)
    .filter((unit) => context.progress.get(unit.id)?.completedAt !== undefined)
    .at(-1);
  const previous = finished ? await loader.unit(finished.id) : null;
  for (const unit of [context.current, previous]) {
    if (!unit?.storyId) continue;
    const row = context.progress.get(unit.id);
    if (!storyOpen(unit, row?.completedAt !== undefined, row?.lessonsDone ?? [])) continue;
    const read = await db.xpLedger.where('source').equals(`story:${unit.storyId}`).count();
    if (read > 0) continue;
    const story = (await loader.stories(unit.level)).find((entry) => entry.id === unit.storyId);
    if (story) {
      return {
        id: story.id,
        titleAz: story.titleAz,
        titleEn: story.titleEn,
        episode: story.episode,
      };
    }
  }
  return null;
}

async function mediaPick(loader: SideLoader, context: SideContext): Promise<SideMedia | null> {
  const fitting = (await loader.resources()).filter(
    (resource) => resource.levels.includes(context.level) && linkOf(resource) !== '',
  );
  const resource = pickByDate(
    preferFitting(fitting, (entry) => entry.themes, context.themes),
    context.date,
    'media',
  );
  if (!resource) return null;
  return {
    id: resource.id,
    title: resource.title,
    type: resource.type,
    ...(resource.creator ? { creator: resource.creator } : {}),
    ...(resource.minutes ? { minutes: resource.minutes } : {}),
    href: linkOf(resource),
  };
}

async function paceOf(db: NarDb, context: SideContext): Promise<SidePace | null> {
  const [activity, immersion] = await Promise.all([
    db.activity.toArray(),
    db.immersionLog.toArray(),
  ]);
  const perDay = hoursPerDay(activity, immersion, context.date);
  const forecast = levelForecast(
    context.level,
    hoursDone(activity, immersion),
    perDay,
    context.date,
  );
  if (forecast.next === null || forecast.date === null) return null;
  return {
    next: forecast.next,
    date: forecast.date,
    hoursLeft: forecast.hoursLeft,
    perDayMinutes: Math.round(perDay * 60),
  };
}

export async function loadSide(
  db: NarDb,
  loader: SideLoader,
  context: SideContext,
): Promise<TodaySide> {
  const [story, media, pace] = await Promise.all([
    quietly(() => continueStory(db, loader, context)),
    quietly(() => mediaPick(loader, context)),
    quietly(() => paceOf(db, context)),
  ]);
  return { story, media, pace, idea: realEnglishFor(context.level, context.date, context.themes) };
}
