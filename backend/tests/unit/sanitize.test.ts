import { describe, expect, it } from 'vitest';
import { sanitizeCode, sanitizePlainText, sanitizeTags } from '../../src/shared/security/sanitize';

describe('sanitizePlainText', () => {
  it('removes control characters and collapses whitespace', () => {
    expect(sanitizePlainText('  Neon\u0007   Button\n\t ')).toBe('Neon Button');
  });

  it('keeps single blank lines in multiline mode', () => {
    expect(sanitizePlainText('a\r\n\r\n\r\n\r\nb', { multiline: true })).toBe('a\n\nb');
  });

  it('does not touch HTML: escaping is the renderer job', () => {
    expect(sanitizePlainText('<b>hi</b>')).toBe('<b>hi</b>');
  });
});

describe('sanitizeCode', () => {
  it('strips NUL bytes and normalises CRLF to LF', () => {
    expect(sanitizeCode('int main()\r\n{\u0000}\r')).toBe('int main()\n{}\n');
  });

  it('keeps script tags untouched (code is data)', () => {
    const js = '<script>alert(1)</script>';
    expect(sanitizeCode(js)).toBe(js);
  });
});

describe('sanitizeTags', () => {
  it('normalises, deduplicates and limits tags', () => {
    const tags = sanitizeTags([
      'CSS',
      'css',
      ' Glass Morphism ',
      'c++',
      '<x>',
      '',
      'a',
      'b',
      'c',
      'd',
      'e',
      'f',
    ]);
    expect(tags).toEqual(['css', 'glass-morphism', 'c++', 'x', 'a', 'b', 'c', 'd']);
  });
});
