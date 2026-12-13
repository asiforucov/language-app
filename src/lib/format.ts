export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const megabytes = bytes / (1024 * 1024);
  if (megabytes < 1000) {
    const text = megabytes >= 100 ? String(Math.round(megabytes)) : megabytes.toFixed(1);
    return `${text.replace('.', ',')} MB`;
  }
  return `${(megabytes / 1024).toFixed(1).replace('.', ',')} GB`;
}

export function formatLocalDateTime(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
