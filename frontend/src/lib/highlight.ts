import type { HighlighterCore } from 'shiki/core';

/**
 * Lazy, fine-grained Shiki singleton.
 *
 * @description Shiki uses the same TextMate grammars as VS Code, so cards look exactly like the
 * editor. Instead of the full bundle (200+ languages → hundreds of chunks), we build a *core*
 * highlighter with only the grammars CodeCanvas supports. Everything is loaded through dynamic
 * `import()` the first time a card needs it, so none of it is in the initial bundle.
 */
let highlighterPromise: Promise<HighlighterCore> | null = null;

/** Shiki grammar loaders for every language id used by `lib/languages.ts`. */
const GRAMMARS = {
  tsx: () => import('shiki/langs/tsx.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  cpp: () => import('shiki/langs/cpp.mjs'),
  c: () => import('shiki/langs/c.mjs'),
  csharp: () => import('shiki/langs/csharp.mjs'),
  java: () => import('shiki/langs/java.mjs'),
  kotlin: () => import('shiki/langs/kotlin.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  php: () => import('shiki/langs/php.mjs'),
  ruby: () => import('shiki/langs/ruby.mjs'),
  swift: () => import('shiki/langs/swift.mjs'),
  bash: () => import('shiki/langs/bash.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  docker: () => import('shiki/langs/docker.mjs'),
} as const;

function getHighlighter(): Promise<HighlighterCore> {
  highlighterPromise ??= import('shiki/core').then(({ createHighlighterCore }) =>
    createHighlighterCore({
      themes: [
        import('shiki/themes/github-dark-default.mjs'),
        import('shiki/themes/github-light-default.mjs'),
      ],
      langs: [],
      loadWasm: import('shiki/wasm'),
    }),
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
  let language = lang in GRAMMARS ? lang : 'text';
  if (language !== 'text' && !highlighter.getLoadedLanguages().includes(language)) {
    try {
      await highlighter.loadLanguage(GRAMMARS[language as keyof typeof GRAMMARS]());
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
