const BASE = {
  cards: 'id, itemId, [suspended+due], state, itemKind, level',
  reviewLogs: '++id, cardId, ts',
  attempts: '++id, exerciseId, ts, unitId',
  unitProgress: 'unitId',
  lessonState: 'lessonId',
  missions: 'date',
  settings: 'key',
  profile: 'id',
  xpLedger: '++id, date, source',
  streak: 'id',
  quests: 'id',
  achievements: 'id',
  immersionLog: '++id, date',
  notes: '++id, targetId',
  journal: '++id, date',
  errorNotebook: '++id, tag, ts, resolved',
  customItems: 'id',
  lists: 'id',
  listItems: '[listId+itemId], listId, itemId',
  writingDrafts: 'taskId',
  clipFlags: 'clipId',
  snapshots: '++id, ts',
  audioCache: 'packId',
  diagnostics: '++id, ts',
} as const;

export const STORES_V1 = BASE;

export const STORES_V2 = { ...BASE, activity: 'date' } as const;

export const STORES = { ...STORES_V2, reflections: 'week' } as const;
