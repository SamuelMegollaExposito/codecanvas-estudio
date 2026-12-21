/**
 * Input sanitisation helpers.
 *
 * @description CodeCanvas stores *code*, so it must never "clean" HTML/JS the way a blog
 * would (that would destroy the snippet). Security is achieved in layers instead:
 *  1. Plain-text fields (titles, bios, comments) are normalised here: control characters
 *     removed, whitespace collapsed. React escapes them again when rendering.
 *  2. Code fields keep their content byte-for-byte except NUL bytes (PostgreSQL rejects them).
 *  3. Rendering of components happens only inside a sandboxed, origin-less `<iframe>`
 *     on the frontend (see `frontend/src/lib/sandbox.ts`), so user JS can never reach the app.
 */

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Normalises a single-line or short multi-line plain-text value.
 *
 * @param value - Raw user input.
 * @param options.multiline - Keep line breaks (descriptions, comments). Defaults to `false`.
 * @returns The trimmed text without control characters.
 */
export function sanitizePlainText(value: string, options: { multiline?: boolean } = {}): string {
  const withoutControl = value.replace(CONTROL_CHARS, '');
  if (options.multiline) {
    return withoutControl
      .replace(/\r\n?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  return withoutControl.replace(/\s+/g, ' ').trim();
}

/**
 * Prepares source code for storage: removes NUL bytes and normalises line endings to LF.
 *
 * @param value - Raw code from the editor.
 * @returns Code safe to persist in a PostgreSQL `text` column.
 */
export function sanitizeCode(value: string): string {
  return value.replaceAll('\u0000', '').replace(/\r\n?/g, '\n');
}

/**
 * Normalises a list of tags: lower-case, kebab-case, unique, max 8.
 *
 * @param tags - Raw tags.
 * @returns Clean tag list.
 */
export function sanitizeTags(tags: string[]): string[] {
  const clean = tags
    .map((t) =>
      t
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9+#.\s-]/g, '')
        .replace(/\s+/g, '-'),
    )
    .filter((t) => t.length > 0 && t.length <= 24);
  return [...new Set(clean)].slice(0, 8);
}
