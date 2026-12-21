import { describe, expect, it } from 'vitest';
import { toQueryString } from './api';
import { compactNumber, gradientFor, initials, timeAgo } from './format';
import { languageUi } from './languages';

describe('format helpers', () => {
  it('compacts numbers', () => {
    expect(compactNumber(950)).toBe('950');
    expect(compactNumber(1200)).toBe('1.2k');
  });

  it('formats relative time', () => {
    const now = Date.parse('2026-12-22T12:00:00Z');
    expect(timeAgo('2026-12-22T11:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-12-22T09:00:00Z', now)).toBe('3 hours ago');
    expect(timeAgo('2026-12-21T12:00:00Z', now)).toBe('yesterday');
  });

  it('builds initials and stable gradients', () => {
    expect(initials('Nova Reyes')).toBe('NR');
    expect(initials('')).toBe('?');
    expect(gradientFor('nova')).toBe(gradientFor('nova'));
  });

  it('serialises query strings skipping empty values', () => {
    expect(toQueryString({ q: 'neon button', kind: undefined, limit: 6, empty: '' })).toBe(
      '?q=neon+button&limit=6',
    );
    expect(toQueryString({})).toBe('');
  });

  it('falls back for unknown languages', () => {
    expect(languageUi('cpp').label).toBe('C++');
    expect(languageUi('brainfuck').extension).toBe('txt');
  });
});
