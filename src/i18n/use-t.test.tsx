import { act, renderHook, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useShellStore } from '@/app/shell-store';
import { DEFAULT_PREFS, useUiStore } from '@/app/ui-store';
import { Msg } from './Msg';
import { useResolved, useT } from './use-t';

afterEach(() => {
  useShellStore.setState({ level: 'A0', dueCount: 0, streakDays: 0 });
  useUiStore.setState({ ...DEFAULT_PREFS });
});

describe('useT', () => {
  it('returns Azerbaijani at A0 and interpolates params', () => {
    const { result } = renderHook(() => useT());
    expect(result.current('nav.review')).toBe('Təkrar');
    expect(result.current('shell.reviewBadge', { count: 62 })).toBe('Təkrar üçün 62 kart var');
  });

  it('follows the level and the manual preference', () => {
    const { result } = renderHook(() => useT());
    act(() => {
      useShellStore.getState().setShell({ level: 'B1' });
    });
    expect(result.current('nav.review')).toBe('Review');
    expect(result.current('error.title')).toBe('Nəsə alınmadı');
    act(() => {
      useUiStore.getState().update({ uiLang: 'az' });
    });
    expect(result.current('nav.review')).toBe('Təkrar');
    act(() => {
      useUiStore.getState().update({ uiLang: 'en' });
    });
    expect(result.current('error.title')).toBe('Something went wrong');
  });

  it('resolves secondary and tap-through text', () => {
    const { result } = renderHook(() => useResolved());
    act(() => {
      useShellStore.getState().setShell({ level: 'A2' });
    });
    expect(result.current('nav.review').secondary?.text).toBe('Review');
    act(() => {
      useShellStore.getState().setShell({ level: 'B2' });
    });
    expect(result.current('status.notYet').onTap?.text).toBe('Hələ yox');
  });
});

describe('Msg', () => {
  it('renders one line at A0 and two lines with language tags at A2', () => {
    const { rerender } = render(<Msg k="nav.review" />);
    expect(screen.getByText('Təkrar')).toHaveAttribute('lang', 'az');
    expect(screen.queryByText('Review')).toBeNull();
    act(() => {
      useShellStore.getState().setShell({ level: 'A2' });
    });
    rerender(<Msg k="nav.review" />);
    expect(screen.getByText('Təkrar')).toHaveAttribute('lang', 'az');
    expect(screen.getByText('Review')).toHaveAttribute('lang', 'en');
  });
});
