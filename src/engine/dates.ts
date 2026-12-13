export type DateKey = string;

const PARTS = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let known = PARTS.get(timeZone);
  if (!known) {
    known = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    PARTS.set(timeZone, known);
  }
  return known;
}

export function localDateKey(instant: Date | number, timeZone: string): DateKey {
  const parts = formatter(timeZone).formatToParts(instant);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

const HOURS = new Map<string, Intl.DateTimeFormat>();

export function localHour(instant: Date | number, timeZone: string): number {
  let known = HOURS.get(timeZone);
  if (!known) {
    known = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', hourCycle: 'h23' });
    HOURS.set(timeZone, known);
  }
  const hour = known.formatToParts(instant).find((part) => part.type === 'hour')?.value;
  return Number(hour ?? '0') % 24;
}

function toUtcDay(key: DateKey): number {
  const [year, month, day] = key.split('-').map(Number) as [number, number, number];
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export function addDays(key: DateKey, days: number): DateKey {
  return new Date((toUtcDay(key) + days) * 86_400_000).toISOString().slice(0, 10);
}

export function dayDiff(from: DateKey, to: DateKey): number {
  return toUtcDay(to) - toUtcDay(from);
}

export function weekdayOf(key: DateKey): number {
  return new Date(toUtcDay(key) * 86_400_000).getUTCDay();
}

export function nextWeekday(from: DateKey, weekday: number): DateKey {
  return addDays(from, (weekday - weekdayOf(from) + 7) % 7);
}

export function isoWeekKey(key: DateKey): string {
  const day = toUtcDay(key);
  const weekday = (new Date(day * 86_400_000).getUTCDay() + 6) % 7;
  const thursday = day - weekday + 3;
  const year = new Date(thursday * 86_400_000).getUTCFullYear();
  const firstThursday = toUtcDay(`${year}-01-04`);
  const firstWeekStart =
    firstThursday - ((new Date(firstThursday * 86_400_000).getUTCDay() + 6) % 7);
  const week = Math.floor((thursday - firstThursday + (firstThursday - firstWeekStart)) / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function monthKey(key: DateKey): string {
  return key.slice(0, 7);
}

export function daysBetween(keys: readonly DateKey[]): DateKey[] {
  const sorted = [...keys].sort();
  const first = sorted[0];
  const last = sorted.at(-1);
  if (first === undefined || last === undefined) return [];
  const out: DateKey[] = [];
  for (let key = first; key <= last; key = addDays(key, 1)) out.push(key);
  return out;
}
