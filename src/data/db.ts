import Dexie, { type Table } from 'dexie';
import { STORES, STORES_V1, STORES_V2 } from './stores';
import type {
  AchievementEarned,
  Attempt,
  AudioCacheRow,
  Card,
  ClipFlag,
  CustomItem,
  Diagnostic,
  ErrorNotebookRow,
  ImmersionLogRow,
  JournalRow,
  LessonState,
  ListItemRow,
  ListRow,
  Mission,
  NoteRow,
  Profile,
  QuestProgress,
  Reflection,
  ReviewLogRow,
  Setting,
  Snapshot,
  ActivityRow,
  Streak,
  UnitProgress,
  WritingDraft,
  XpLedgerRow,
} from './schemas';

export const CURRENT_SCHEMA_VERSION = 3;
export const DB_NAME = 'narenglish';

export class NarDb extends Dexie {
  cards!: Table<Card, string>;
  reviewLogs!: Table<ReviewLogRow, number>;
  attempts!: Table<Attempt, number>;
  unitProgress!: Table<UnitProgress, string>;
  lessonState!: Table<LessonState, string>;
  missions!: Table<Mission, string>;
  settings!: Table<Setting, string>;
  profile!: Table<Profile, string>;
  xpLedger!: Table<XpLedgerRow, number>;
  streak!: Table<Streak, string>;
  activity!: Table<ActivityRow, string>;
  reflections!: Table<Reflection, string>;
  quests!: Table<QuestProgress, string>;
  achievements!: Table<AchievementEarned, string>;
  immersionLog!: Table<ImmersionLogRow, number>;
  notes!: Table<NoteRow, number>;
  journal!: Table<JournalRow, number>;
  errorNotebook!: Table<ErrorNotebookRow, number>;
  customItems!: Table<CustomItem, string>;
  lists!: Table<ListRow, string>;
  listItems!: Table<ListItemRow, [string, string]>;
  writingDrafts!: Table<WritingDraft, string>;
  snapshots!: Table<Snapshot, number>;
  audioCache!: Table<AudioCacheRow, string>;
  diagnostics!: Table<Diagnostic, number>;
  clipFlags!: Table<ClipFlag, string>;

  constructor(name: string = DB_NAME, options?: ConstructorParameters<typeof Dexie>[1]) {
    super(name, options);
    this.version(1).stores(STORES_V1);
    this.version(2).stores(STORES_V2);
    this.version(CURRENT_SCHEMA_VERSION).stores(STORES);
  }
}

export type StorageMode = 'persistent' | 'memory';

export interface OpenedDatabase {
  db: NarDb;
  mode: StorageMode;
  error?: Error;
}

export async function openDatabase(name: string = DB_NAME): Promise<OpenedDatabase> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is not available');
    const db = new NarDb(name);
    await db.open();
    return { db, mode: 'persistent' };
  } catch (error) {
    const reason = error instanceof Error ? error : new Error(String(error));
    const { IDBFactory, IDBKeyRange } = await import('fake-indexeddb');
    const db = new NarDb(name, { indexedDB: new IDBFactory(), IDBKeyRange });
    await db.open();
    return { db, mode: 'memory', error: reason };
  }
}

let shared: Promise<OpenedDatabase> | null = null;

export function getDatabase(): Promise<OpenedDatabase> {
  shared ??= openDatabase();
  return shared;
}

export function resetSharedDatabase(): void {
  shared = null;
}
