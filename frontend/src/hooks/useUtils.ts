import { useEffect, useRef, useState, type RefObject } from 'react';

/** Returns `value` once it stopped changing for `delay` ms (search-as-you-type, live preview). */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/**
 * Global keyboard shortcut. `combo` like "mod+k" where `mod` = Cmd on macOS, Ctrl elsewhere.
 * @param combo - Shortcut description.
 * @param handler - Callback; the default browser action is prevented.
 */
export function useHotkey(combo: string, handler: (e: KeyboardEvent) => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const parts = combo.toLowerCase().split('+');
    const key = parts[parts.length - 1];
    const needsMod = parts.includes('mod');
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== key) return;
      if (needsMod && !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [combo]);
}

/**
 * `true` once the element entered the viewport (stays true). Used to mount heavy iframes lazily
 * and to trigger infinite scrolling.
 */
export function useInView<T extends Element>(
  rootMargin = '200px',
  once = true,
): [RefObject<T>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin, once]);
  return [ref, inView];
}
