import { describe, expect, it } from 'vitest';
import { MemoryCacheStore } from '../../src/infrastructure/cache/memory-cache-store';
import { remember } from '../../src/infrastructure/cache/cache-store';
import { fileNameFor } from '../../src/modules/snippets/languages';
import { buildStandaloneHtml } from '../../src/modules/snippets/snippet.service';
import { cursorArgs, toCursorPage } from '../../src/shared/http/pagination';

describe('fileNameFor', () => {
  it('slugifies the title and picks the extension', () => {
    expect(fileNameFor('C++20 Concepts: Type-safe Stats!', 'cpp')).toBe(
      'c-20-concepts-type-safe-stats.cpp',
    );
    expect(fileNameFor('useDebounce Hook', 'typescript')).toBe('usedebounce-hook.ts');
  });

  it('falls back to snippet.txt', () => {
    expect(fileNameFor('***', 'brainfuck')).toBe('snippet.txt');
  });
});

describe('buildStandaloneHtml', () => {
  it('escapes the title and closing script tags inside user JS', () => {
    const doc = buildStandaloneHtml(
      '<Neon>',
      '<b>hi</b>',
      'b{color:red}',
      'const s = "</script><img src=x>";',
    );
    expect(doc).toContain('<title>&#60;Neon&#62;</title>');
    expect(doc).toContain('"<\\/script><img src=x>"');
    expect(doc.match(/<\/script>/g)).toHaveLength(1);
  });
});

describe('cursor pagination helpers', () => {
  it('requests one extra row and skips the cursor row', () => {
    expect(cursorArgs(undefined, 10)).toEqual({ take: 11 });
    expect(cursorArgs('abc', 10)).toEqual({ take: 11, skip: 1, cursor: { id: 'abc' } });
  });

  it('derives nextCursor from the extra row', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(toCursorPage(rows, 2)).toEqual({ items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'b' });
    expect(toCursorPage(rows, 3)).toEqual({ items: rows, nextCursor: null });
  });
});

describe('MemoryCacheStore + remember', () => {
  it('computes once and serves from cache afterwards', async () => {
    const cache = new MemoryCacheStore();
    let calls = 0;
    const loader = async () => ({ value: ++calls });
    expect(await remember(cache, 'k', 60, loader)).toEqual({ value: 1 });
    expect(await remember(cache, 'k', 60, loader)).toEqual({ value: 1 });
    await cache.delByPrefix('k');
    expect(await remember(cache, 'k', 60, loader)).toEqual({ value: 2 });
  });

  it('expires entries', async () => {
    const cache = new MemoryCacheStore();
    await cache.set('k', 1, -1);
    expect(await cache.get('k')).toBeNull();
  });
});
