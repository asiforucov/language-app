const MONTHS_AZ = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avqust',
  'sentyabr',
  'oktyabr',
  'noyabr',
  'dekabr',
] as const;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

interface DateParts {
  year: number;
  month: number;
  day: number;
}

function parts(iso: string): DateParts {
  const match = ISO_DATE.exec(iso);
  if (!match) throw new Error(`Invalid ISO date: ${iso}`);
  const [, year, month, day] = match;
  return { year: Number(year), month: Number(month), day: Number(day) };
}

export function formatDateNumeric(iso: string): string {
  const { year, month, day } = parts(iso);
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
}

export function formatDateAz(iso: string): string {
  const { year, month, day } = parts(iso);
  const name = MONTHS_AZ[month - 1];
  if (!name) throw new Error(`Invalid month in ISO date: ${iso}`);
  return `${day} ${name} ${year}`;
}

export function monthNameAz(month: number): string {
  const name = MONTHS_AZ[month - 1];
  if (!name) throw new Error(`Invalid month: ${month}`);
  return name;
}

const WEEKDAYS_AZ = [
  'Bazar',
  'Bazar ertəsi',
  'Çərşənbə axşamı',
  'Çərşənbə',
  'Cümə axşamı',
  'Cümə',
  'Şənbə',
] as const;
const WEEKDAYS_SHORT_AZ = ['Baz.', 'B.e.', 'Ç.a.', 'Çər.', 'C.a.', 'Cüm.', 'Şən.'] as const;

function weekdayIndex(iso: string): number {
  const { year, month, day } = parts(iso);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function weekdayNameAz(index: number): string {
  const name = WEEKDAYS_AZ[index];
  if (!name) throw new Error(`Invalid weekday: ${index}`);
  return name;
}

export function weekdayAz(iso: string): string {
  const name = WEEKDAYS_AZ[weekdayIndex(iso)];
  if (!name) throw new Error(`Invalid date: ${iso}`);
  return name;
}

export function weekdayShortAz(iso: string): string {
  const name = WEEKDAYS_SHORT_AZ[weekdayIndex(iso)];
  if (!name) throw new Error(`Invalid date: ${iso}`);
  return name;
}
