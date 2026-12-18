import type { HighlighterGeneric } from 'shiki';

/**
 * Lazy Shiki singleton.
 *
 * @description Shiki uses the same TextMate grammars as VS Code, so cards look exactly like the
 * editor. It is loaded with a dynamic `import()` the first time a card needs it, which keeps it
 * out of the initial bundle; languages are loaded on demand and cached by the highlighter.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let highlighterPromise: Promise<HighlighterGeneric<any, any>> | null = null;

function getHighlighter() {
  highlighterPromise ??= import('shiki').then(({ createHighlighter }) =>
    createHighlighter({ themes: ['github-dark-default', 'github-light-default'], langs: [] }),
  );
  return highlighterPromise;
}

/**
 * Highlights code into HTML containing both light and dark colours as CSS variables
 * (`--shiki-light` / `--shiki-dark`), so switching theme needs no re-render.
 *
 * @param code - Source code.
 * @param lang - Shiki language id (falls back to plain text when unknown).
 * @returns HTML string (`<pre class="shiki">...`).
 */
export async function highlight(code: string, lang: string): Promise<string> {
  const highlighter = await getHighlighter();
  let language = lang;
  if (!highlighter.getLoadedLanguages().includes(language)) {
    try {
      await highlighter.loadLanguage(language as never);
    } catch {
      language = 'text';
    }
  }
  return highlighter.codeToHtml(code, {
    lang: language,
    themes: { light: 'github-light-default', dark: 'github-dark-default' },
    defaultColor: false,
  });
}
