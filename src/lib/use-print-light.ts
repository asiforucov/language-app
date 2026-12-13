import { useEffect } from 'react';

export function usePrintLight(): void {
  useEffect(() => {
    const root = document.documentElement;
    let before: string | undefined;
    const prepare = () => {
      before = root.dataset['theme'];
      root.dataset['theme'] = 'light';
    };
    const restore = () => {
      if (before !== undefined) root.dataset['theme'] = before;
    };
    window.addEventListener('beforeprint', prepare);
    window.addEventListener('afterprint', restore);
    return () => {
      window.removeEventListener('beforeprint', prepare);
      window.removeEventListener('afterprint', restore);
    };
  }, []);
}
