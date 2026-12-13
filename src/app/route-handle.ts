import type { LucideIcon } from 'lucide-react';
import type { DictKey } from '@/i18n/dictionary';

export interface RouteHandle {
  titleKey: DictKey;
  icon?: LucideIcon;
  layout?: 'app' | 'focus';
}

export function hasTitleKey(handle: unknown): handle is RouteHandle {
  return typeof handle === 'object' && handle !== null && 'titleKey' in handle;
}
