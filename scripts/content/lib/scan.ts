import { FORBIDDEN_RESOURCE_FIELDS } from '@/engine/content-rules';

export interface TextEntry {
  path: string;
  value: string;
  az: boolean;
}

export function collectStrings(value: unknown, path: string, az: boolean, out: TextEntry[]): void {
  if (typeof value === 'string') {
    out.push({ path, value, az });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      collectStrings(item, `${path}.${index}`, az, out);
    });
    return;
  }
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      collectStrings(child, path === '' ? key : `${path}.${key}`, az || /(?:Az|^az)$/.test(key), out);
    }
  }
}

export function findForbiddenKeys(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => findForbiddenKeys(item, `${path}.${index}`));
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, child]) => {
      const here = path === '' ? key : `${path}.${key}`;
      const own = (FORBIDDEN_RESOURCE_FIELDS as readonly string[]).includes(key) ? [here] : [];
      return [...own, ...findForbiddenKeys(child, here)];
    });
  }
  return [];
}

