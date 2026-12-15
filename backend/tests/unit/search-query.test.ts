import { describe, expect, it } from 'vitest';
import { buildPrefixTsQuery } from '../../src/modules/search/search.query';

describe('buildPrefixTsQuery', () => {
  it('turns words into AND-ed prefix terms', () => {
    expect(buildPrefixTsQuery('React  hook')).toBe('react:* & hook:*');
  });

  it('drops tsquery operators so malformed input cannot throw', () => {
    expect(buildPrefixTsQuery("c++ (glass | !neon) ' & :*")).toBe('c:* & glass:* & neon:*');
  });

  it('keeps unicode letters and underscores', () => {
    expect(buildPrefixTsQuery('función use_debounce')).toBe('función:* & use_debounce:*');
  });

  it('returns null when there is nothing to search', () => {
    expect(buildPrefixTsQuery('   !!! ')).toBeNull();
  });

  it('limits the number of terms', () => {
    expect(buildPrefixTsQuery('a b c d e f g h i j', 3)).toBe('a:* & b:* & c:*');
  });
});
