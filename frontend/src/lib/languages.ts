/**
 * UI metadata per language: label, brand colour (badges, stats bar), Monaco and Shiki ids.
 * Kept in sync with `backend/src/modules/snippets/languages.ts`.
 */
export interface LanguageUi {
  label: string;
  color: string;
  monaco: string;
  shiki: string;
  extension: string;
}

export const LANGUAGE_UI: Record<string, LanguageUi> = {
  typescript: {
    label: 'TypeScript',
    color: '#3178c6',
    monaco: 'typescript',
    shiki: 'tsx',
    extension: 'ts',
  },
  tsx: { label: 'TSX', color: '#3178c6', monaco: 'typescript', shiki: 'tsx', extension: 'tsx' },
  javascript: {
    label: 'JavaScript',
    color: '#f7df1e',
    monaco: 'javascript',
    shiki: 'jsx',
    extension: 'js',
  },
  jsx: { label: 'JSX', color: '#f7df1e', monaco: 'javascript', shiki: 'jsx', extension: 'jsx' },
  html: { label: 'HTML', color: '#e34f26', monaco: 'html', shiki: 'html', extension: 'html' },
  css: { label: 'CSS', color: '#2965f1', monaco: 'css', shiki: 'css', extension: 'css' },
  cpp: { label: 'C++', color: '#00599c', monaco: 'cpp', shiki: 'cpp', extension: 'cpp' },
  c: { label: 'C', color: '#a8b9cc', monaco: 'c', shiki: 'c', extension: 'c' },
  csharp: { label: 'C#', color: '#9b4f96', monaco: 'csharp', shiki: 'csharp', extension: 'cs' },
  java: { label: 'Java', color: '#ea2d2e', monaco: 'java', shiki: 'java', extension: 'java' },
  kotlin: { label: 'Kotlin', color: '#a97bff', monaco: 'kotlin', shiki: 'kotlin', extension: 'kt' },
  python: { label: 'Python', color: '#3776ab', monaco: 'python', shiki: 'python', extension: 'py' },
  go: { label: 'Go', color: '#00add8', monaco: 'go', shiki: 'go', extension: 'go' },
  rust: { label: 'Rust', color: '#dea584', monaco: 'rust', shiki: 'rust', extension: 'rs' },
  php: { label: 'PHP', color: '#777bb4', monaco: 'php', shiki: 'php', extension: 'php' },
  ruby: { label: 'Ruby', color: '#cc342d', monaco: 'ruby', shiki: 'ruby', extension: 'rb' },
  swift: { label: 'Swift', color: '#f05138', monaco: 'swift', shiki: 'swift', extension: 'swift' },
  bash: { label: 'Bash', color: '#4eaa25', monaco: 'shell', shiki: 'bash', extension: 'sh' },
  sql: { label: 'SQL', color: '#e38c00', monaco: 'sql', shiki: 'sql', extension: 'sql' },
  json: { label: 'JSON', color: '#8b8b8b', monaco: 'json', shiki: 'json', extension: 'json' },
  yaml: { label: 'YAML', color: '#cb171e', monaco: 'yaml', shiki: 'yaml', extension: 'yml' },
  markdown: {
    label: 'Markdown',
    color: '#6b7280',
    monaco: 'markdown',
    shiki: 'markdown',
    extension: 'md',
  },
  dockerfile: {
    label: 'Dockerfile',
    color: '#2496ed',
    monaco: 'dockerfile',
    shiki: 'docker',
    extension: 'dockerfile',
  },
};

const FALLBACK: LanguageUi = {
  label: 'Text',
  color: '#6b7280',
  monaco: 'plaintext',
  shiki: 'text',
  extension: 'txt',
};

/** Returns UI metadata for a language id, with a neutral fallback. */
export function languageUi(id: string): LanguageUi {
  return LANGUAGE_UI[id] ?? FALLBACK;
}

/** Language ids selectable for code snippets, alphabetically by label. */
export const SNIPPET_LANGUAGES = Object.entries(LANGUAGE_UI)
  .filter(([id]) => id !== 'html' && id !== 'css')
  .sort(([, a], [, b]) => a.label.localeCompare(b.label))
  .map(([id, meta]) => ({ id, ...meta }));
