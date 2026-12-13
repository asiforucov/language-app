import { useEffect, useRef, useState } from 'react';

export type AsyncState<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: Error };

interface Settled<T> {
  key: string;
  result: AsyncState<T>;
}

export function useAsync<T>(load: () => Promise<T>, deps: readonly unknown[]): AsyncState<T> {
  const key = deps.map(String).join('|');
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let active = true;
    loadRef.current().then(
      (data) => {
        if (active) setSettled({ key, result: { status: 'ready', data } });
      },
      (error: unknown) => {
        if (active) {
          setSettled({
            key,
            result: {
              status: 'error',
              error: error instanceof Error ? error : new Error(String(error)),
            },
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [key]);

  return settled?.key === key ? settled.result : { status: 'loading' };
}
