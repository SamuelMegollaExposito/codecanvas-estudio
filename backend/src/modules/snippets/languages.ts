/**
 * Catalogue of supported languages.
 *
 * @description Single source of truth used to validate input (`language` must be one of these ids)
 * and to choose the file extension when a snippet is downloaded as a real file.
 */
export const LANGUAGES = {
  typescript: { label: 'TypeScript', extension: 'ts' },
  tsx: { label: 'TSX', extension: 'tsx' },
  javascript: { label: 'JavaScript', extension: 'js' },
  jsx: { label: 'JSX', extension: 'jsx' },
  html: { label: 'HTML', extension: 'html' },
  css: { label: 'CSS', extension: 'css' },
  cpp: { label: 'C++', extension: 'cpp' },
  c: { label: 'C', extension: 'c' },
  csharp: { label: 'C#', extension: 'cs' },
  java: { label: 'Java', extension: 'java' },
  kotlin: { label: 'Kotlin', extension: 'kt' },
  python: { label: 'Python', extension: 'py' },
  go: { label: 'Go', extension: 'go' },
  rust: { label: 'Rust', extension: 'rs' },
  php: { label: 'PHP', extension: 'php' },
  ruby: { label: 'Ruby', extension: 'rb' },
  swift: { label: 'Swift', extension: 'swift' },
  bash: { label: 'Bash', extension: 'sh' },
  sql: { label: 'SQL', extension: 'sql' },
  json: { label: 'JSON', extension: 'json' },
  yaml: { label: 'YAML', extension: 'yml' },
  markdown: { label: 'Markdown', extension: 'md' },
  dockerfile: { label: 'Dockerfile', extension: 'dockerfile' },
} as const;

/** Union of every valid language id (`'typescript' | 'cpp' | ...`). */
export type LanguageId = keyof typeof LANGUAGES;

/** Tuple form required by `z.enum`. */
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as [LanguageId, ...LanguageId[]];

/**
 * Builds a safe download file name such as `neon-glow-button.html`.
 *
 * @param title - Snippet title.
 * @param language - Language id (unknown ids fall back to `.txt`).
 * @returns Slugified file name with the right extension.
 */
export function fileNameFor(title: string, language: string): string {
  const slug =
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'snippet';
  const ext = (LANGUAGES as Record<string, { extension: string }>)[language]?.extension ?? 'txt';
  return `${slug}.${ext}`;
}
