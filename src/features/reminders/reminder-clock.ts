export const REMINDER_WINDOW_MINUTES = 60;
export const SHOWN_KEY = 'narenglish:reminder-shown';

export function reminderDue(
  now: Date,
  time: string | null,
  shownDate: string | null,
  today: string,
): boolean {
  if (time === null || shownDate === today) return false;
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const at = hours * 60 + minutes;
  return nowMinutes >= at && nowMinutes < at + REMINDER_WINDOW_MINUTES;
}

export function readShown(): string | null {
  try {
    return window.localStorage.getItem(SHOWN_KEY);
  } catch {
    return null;
  }
}

export function markShown(date: string): void {
  try {
    window.localStorage.setItem(SHOWN_KEY, date);
  } catch {
    return;
  }
}
