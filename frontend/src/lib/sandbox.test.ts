import { describe, expect, it } from 'vitest';
import {
  buildSandboxDocument,
  escapeClosingTag,
  isSandboxMessage,
  PREVIEW_CSP,
  SANDBOX_PERMISSIONS,
} from './sandbox';

describe('sandbox security', () => {
  it('only grants script execution (no same-origin, forms, popups or top navigation)', () => {
    expect(SANDBOX_PERMISSIONS).toBe('allow-scripts');
  });

  it('blocks network access from previews through CSP', () => {
    expect(PREVIEW_CSP).toContain("connect-src 'none'");
    expect(PREVIEW_CSP).toContain("default-src 'none'");
    expect(PREVIEW_CSP).toContain("form-action 'none'");
  });

  it('escapes closing tags so user code cannot break out of its element', () => {
    expect(escapeClosingTag('a</script><b>', 'script')).toBe('a<\\/script><b>');
    expect(escapeClosingTag('x</STYLE>', 'style')).toBe('x<\\/style>');
  });

  it('builds a document where user JS cannot close the script element early', () => {
    const doc = buildSandboxDocument({
      html: '<p>hi</p>',
      css: 'p{color:red}',
      js: 'const s = "</script><img src=x onerror=alert(1)>";',
    });
    // Exactly one real closing script tag: the one we wrote around the user code.
    expect(doc.match(/<\/script>/g)).toHaveLength(1);
    expect(doc).toContain('Content-Security-Policy');
    expect(doc).toContain('<p>hi</p>');
  });

  it('injects the console bridge only when requested', () => {
    expect(buildSandboxDocument({ html: '', css: '', js: '' })).not.toContain('codecanvas-sandbox');
    expect(buildSandboxDocument({ html: '', css: '', js: '' }, { bridge: true })).toContain(
      'codecanvas-sandbox',
    );
  });

  it('validates messages coming from the frame', () => {
    expect(isSandboxMessage({ source: 'codecanvas-sandbox', type: 'log', args: ['x'] })).toBe(true);
    expect(isSandboxMessage({ source: 'evil', type: 'log', args: [] })).toBe(false);
    expect(isSandboxMessage('string')).toBe(false);
    expect(isSandboxMessage(null)).toBe(false);
  });
});
