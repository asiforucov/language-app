import '@/i18n/dict/gami';
import { showToast } from '@/components/ui/Toast';
import { content, type ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import { syncShell } from '@/app/shell-sync';
import { useShellStore } from '@/app/shell-store';
import { useUiStore } from '@/app/ui-store';
import type { DictKey } from '@/i18n/dictionary';
import type { Params } from '@/i18n/resolve';
import { translate } from '@/i18n/translate';
import { awardAchievements } from './achievements-service';
import { completeMissionIfDone } from './mission-xp';
import { settleQuests } from './quests-service';

export type ProgressLoader = Pick<ContentLoader, 'achievements' | 'quests'>;

async function quietly<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch {
    return null;
  }
}

function say(key: DictKey, params?: Params): string {
  return translate(key, useShellStore.getState().level, useUiStore.getState().uiLang, params);
}

export async function afterSession(
  db: NarDb,
  now: Date,
  loader: ProgressLoader = content,
): Promise<void> {
  const mission = await quietly(() => completeMissionIfDone(db, now));
  const quests = await quietly(() => settleQuests(db, loader, now));
  const achievements = await quietly(() => awardAchievements(db, loader, now));
  for (const view of quests ?? []) {
    showToast({
      tone: 'success',
      title: say('gami.quest.done'),
      message: say('gami.quest.xp', { title: view.quest.titleAz, xp: view.quest.xp }),
    });
  }
  for (const achievement of achievements ?? []) {
    showToast({
      tone: 'success',
      title: achievement.titleAz,
      message: say('gami.achievement.message', { description: achievement.descriptionAz }),
    });
  }
  if ((mission ?? 0) > 0 || (quests?.length ?? 0) > 0) await quietly(() => syncShell(db, now));
}
