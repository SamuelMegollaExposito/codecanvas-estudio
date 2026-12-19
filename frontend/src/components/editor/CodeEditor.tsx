import Editor, { loader, type Monaco } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import CssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker';
import HtmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker';
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';
import { useTheme } from '@/hooks/useTheme';

/**
 * Monaco is bundled locally instead of loaded from a CDN (`@monaco-editor/react` default), so the
 * app works offline and inside Docker. Language services (IntelliSense, validation) run in Web
 * Workers; Vite's `?worker` suffix turns each worker entry into its own bundled file.
 */
self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    if (label === 'css' || label === 'scss' || label === 'less') return new CssWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new HtmlWorker();
    if (label === 'json') return new JsonWorker();
    if (label === 'typescript' || label === 'javascript') return new TsWorker();
    return new EditorWorker();
  },
};
loader.config({ monaco });

/** Registers the CodeCanvas colour themes once (matching the app's design tokens). */
function defineThemes(m: Monaco) {
  m.editor.defineTheme('codecanvas-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#0f1116',
      'editor.lineHighlightBackground': '#171a21',
      'editorLineNumber.foreground': '#3b4050',
      'editorLineNumber.activeForeground': '#9aa0b0',
      'editor.selectionBackground': '#8b5cf640',
      'editorCursor.foreground': '#a78bfa',
      'editorIndentGuide.background1': '#1c1f27',
    },
  });
  m.editor.defineTheme('codecanvas-light', {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: { 'editor.background': '#ffffff', 'editor.lineHighlightBackground': '#f4f5f8' },
  });
}

interface CodeEditorProps {
  value: string;
  language: string;
  onChange: (value: string) => void;
  /** Ctrl/Cmd+S handler (save). */
  onSave?: () => void;
}

/** Professional code editor (the engine of VS Code) wired to the app theme. */
export default function CodeEditor({ value, language, onChange, onSave }: CodeEditorProps) {
  const { theme } = useTheme();
  return (
    <Editor
      value={value}
      language={language}
      theme={theme === 'dark' ? 'codecanvas-dark' : 'codecanvas-light'}
      beforeMount={defineThemes}
      onMount={(editor, m) => {
        editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS, () => onSave?.());
      }}
      onChange={(v) => onChange(v ?? '')}
      loading={<div className="skeleton h-full w-full rounded-none" />}
      options={{
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: 13,
        lineHeight: 21,
        fontLigatures: true,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        smoothScrolling: true,
        cursorSmoothCaretAnimation: 'on',
        padding: { top: 14 },
        tabSize: 2,
        automaticLayout: true,
        renderLineHighlight: 'all',
        bracketPairColorization: { enabled: true },
        wordWrap: 'on',
      }}
    />
  );
}
