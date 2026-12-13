import { create } from 'zustand';
import type { NarDb } from './db';

type Check<T> = (value: unknown) => value is T;

const isInt =
  (min: number, max: number): Check<number> =>
  (value): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

const isNum =
  (min: number, max: number): Check<number> =>
  (value): value is number =>
    typeof value === 'number' && value >= min && value <= max;

const isOneOf =
  <T extends string>(...allowed: T[]): Check<T> =>
  (value): value is T =>
    typeof value === 'string' && (allowed as string[]).includes(value);

const isTime: Check<string> = (value): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const isTimestamp: Check<string> = (value): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value);

const nullable =
  <T>(check: Check<T>): Check<T | null> =>
  (value): value is T | null =>
    value === null || check(value);

const isBoolean: Check<boolean> = (value): value is boolean => typeof value === 'boolean';

const isRecord: Check<Record<string, unknown>> = (value): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNewCards: Check<'auto' | number> = (value): value is 'auto' | number =>
  value === 'auto' || isInt(5, 60)(value);

export interface SettingsValues {
  dailyMinutes: number;
  newCardsPerBatch: 'auto' | number;
  reviewBatchSize: number;
  desiredRetention: number;
  maxIntervalDays: number;
  respell: 'auto' | 'always' | 'never';
  audioSource: 'packs' | 'hq' | 'system';
  playbackSpeed: number;
  eveningTime: string;
  restWeekday: number | null;
  reminderTime: string | null;
  backupReminderDays: number;
  lastBackupAt: string | null;
  pomodoro: boolean;
  onboardingDraft: Record<string, unknown>;
  ui: Record<string, unknown>;
}

export type SettingKey = keyof SettingsValues;

const checks: { [K in SettingKey]: Check<SettingsValues[K]> } = {
  dailyMinutes: isInt(10, 240),
  newCardsPerBatch: isNewCards,
  reviewBatchSize: isInt(20, 500),
  desiredRetention: isNum(0.8, 0.95),
  maxIntervalDays: isInt(30, 730),
  respell: isOneOf('auto', 'always', 'never'),
  audioSource: isOneOf('packs', 'hq', 'system'),
  playbackSpeed: isNum(0.5, 1.5),
  eveningTime: isTime,
  restWeekday: nullable(isInt(0, 6)),
  reminderTime: nullable(isTime),
  backupReminderDays: isInt(7, 90),
  lastBackupAt: nullable(isTimestamp),
  pomodoro: isBoolean,
  onboardingDraft: isRecord,
  ui: isRecord,
};

export const DEFAULT_SETTINGS: SettingsValues = {
  dailyMinutes: 60,
  newCardsPerBatch: 'auto',
  reviewBatchSize: 100,
  desiredRetention: 0.9,
  maxIntervalDays: 365,
  respell: 'auto',
  audioSource: 'packs',
  playbackSpeed: 1,
  eveningTime: '20:00',
  restWeekday: null,
  reminderTime: null,
  backupReminderDays: 14,
  lastBackupAt: null,
  pomodoro: false,
  onboardingDraft: {},
  ui: {},
};

export const SETTING_KEYS = Object.keys(checks) as SettingKey[];

export function isSettingKey(key: string): key is SettingKey {
  return (SETTING_KEYS as string[]).includes(key);
}

export function validateSetting<K extends SettingKey>(key: K, value: unknown): SettingsValues[K] {
  const check = checks[key] as Check<SettingsValues[K]>;
  if (!check(value)) throw new Error(`Invalid value for setting "${key}"`);
  return value;
}

export async function loadSettings(db: NarDb): Promise<SettingsValues> {
  const rows = await db.settings.toArray();
  const values: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (isSettingKey(row.key) && (checks[row.key] as Check<unknown>)(row.value)) {
      values[row.key] = row.value;
    }
  }
  return values as unknown as SettingsValues;
}

export async function saveSetting<K extends SettingKey>(
  db: NarDb,
  key: K,
  value: SettingsValues[K],
  now: Date = new Date(),
): Promise<void> {
  const checked = validateSetting(key, value);
  await db.settings.put({ key, value: checked, updatedAt: now.toISOString() });
}

export function newCardsForLevel(
  setting: SettingsValues['newCardsPerBatch'],
  level: string,
): number {
  if (setting !== 'auto') return setting;
  if (level === 'A0' || level === 'A1') return 25;
  if (level === 'A2') return 30;
  return 35;
}

interface SettingsState {
  values: SettingsValues;
  ready: boolean;
  init: (db: NarDb) => Promise<void>;
  set: <K extends SettingKey>(key: K, value: SettingsValues[K]) => Promise<void>;
}

let activeDb: NarDb | null = null;

export const useSettingsStore = create<SettingsState>()((set) => ({
  values: DEFAULT_SETTINGS,
  ready: false,
  init: async (db) => {
    activeDb = db;
    const values = await loadSettings(db);
    set({ values, ready: true });
  },
  set: async (key, value) => {
    const checked = validateSetting(key, value);
    set((state) => ({ values: { ...state.values, [key]: checked } }));
    if (activeDb) await saveSetting(activeDb, key, checked);
  },
}));
