import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

const listeners = new Set<() => void>();

function current(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** Applies a theme globally: `<html class="dark">` + persisted choice + notify subscribers. */
export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  localStorage.setItem('cc.theme', theme);
  listeners.forEach((l) => l());
}

/**
 * Dark-first theme hook. `useSyncExternalStore` subscribes React to a value that lives outside
 * React (the class on `<html>`), so every component re-renders consistently when it changes.
 */
export function useTheme(): { theme: Theme; toggle: () => void } {
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    current,
    () => 'dark' as Theme,
  );
  const toggle = useCallback(() => applyTheme(current() === 'dark' ? 'light' : 'dark'), []);
  return { theme, toggle };
}
