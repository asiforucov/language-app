import { useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useShellStore } from '@/app/shell-store';
import { useUiStore } from '@/app/ui-store';
import type { DictKey } from './dictionary';
import type { Params } from './resolve';
import { resolveKey, translate } from './translate';
import type { Resolved } from './types';

export type TFunction = (key: DictKey, params?: Params) => string;

function useLocale() {
  return useShellStore(useShallow((state) => ({ level: state.level }))).level;
}

export function useT(): TFunction {
  const level = useLocale();
  const pref = useUiStore((state) => state.uiLang);
  return useCallback((key, params) => translate(key, level, pref, params), [level, pref]);
}

export function useResolved(): (key: DictKey, params?: Params) => Resolved {
  const level = useLocale();
  const pref = useUiStore((state) => state.uiLang);
  return useCallback((key, params) => resolveKey(key, level, pref, params), [level, pref]);
}
