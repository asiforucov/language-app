import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAsync } from './use-async';

describe('useAsync', () => {
  it('goes from loading to ready', async () => {
    const { result } = renderHook(() => useAsync(() => Promise.resolve(42), []));
    expect(result.current).toEqual({ status: 'loading' });
    await waitFor(() => {
      expect(result.current).toEqual({ status: 'ready', data: 42 });
    });
  });

  it('reports errors and wraps non-error rejections', async () => {
    const { result, rerender } = renderHook(
      ({ fail }: { fail: unknown }) =>
        useAsync(() => Promise.reject(fail as Error), [String(fail)]),
      { initialProps: { fail: new Error('boom') } },
    );
    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });
    expect(result.current.status === 'error' && result.current.error.message).toBe('boom');
    rerender({ fail: 'plain text' as unknown as Error });
    await waitFor(() => {
      expect(result.current.status === 'error' && result.current.error.message).toBe('plain text');
    });
  });

  it('shows loading again when the dependencies change and ignores stale results', async () => {
    let release: (value: string) => void = () => undefined;
    const { result, rerender } = renderHook(
      ({ id }: { id: string }) =>
        useAsync(
          () =>
            id === 'slow'
              ? new Promise<string>((resolve) => {
                  release = resolve;
                })
              : Promise.resolve(id),
          [id],
        ),
      { initialProps: { id: 'slow' } },
    );
    rerender({ id: 'fast' });
    expect(result.current).toEqual({ status: 'loading' });
    await waitFor(() => {
      expect(result.current).toEqual({ status: 'ready', data: 'fast' });
    });
    await act(async () => {
      release('late');
      await Promise.resolve();
    });
    expect(result.current).toEqual({ status: 'ready', data: 'fast' });
  });
});
