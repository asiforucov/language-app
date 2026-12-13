import { useCallback, useEffect, useRef, useState } from 'react';
import type { AsyncState } from './use-async';

export function useReload<T>(
  load: () => Promise<T>,
  deps: readonly unknown[],
): { state: AsyncState<T>; reload: () => void } {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' });
  const loadRef = useRef(load);
  const key = `${deps.map(String).join('|')}#${tick}`;

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let active = true;
    loadRef.current().then(
      (data) => {
        if (active) setState({ status: 'ready', data });
      },
      (error: unknown) => {
        if (active) {
          setState({
            status: 'error',
            error: error instanceof Error ? error : new Error(String(error)),
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [key]);

  const reload = useCallback(() => {
    setTick((value) => value + 1);
  }, []);
  return { state, reload };
}
