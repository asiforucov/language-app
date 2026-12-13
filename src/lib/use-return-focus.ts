import { useCallback, useLayoutEffect, useRef } from 'react';

export function useReturnFocus(open: boolean): (event: Event) => void {
  const target = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement) {
      target.current = document.activeElement;
    }
  }, [open]);

  return useCallback((event: Event) => {
    event.preventDefault();
    target.current?.focus({ preventScroll: true });
  }, []);
}
