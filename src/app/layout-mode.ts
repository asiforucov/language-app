import { useEffect } from 'react';

export function useLayoutMode(mode: 'app' | 'focus'): void {
  useEffect(() => {
    document.documentElement.dataset['layout'] = mode;
    return () => {
      delete document.documentElement.dataset['layout'];
    };
  }, [mode]);
}
