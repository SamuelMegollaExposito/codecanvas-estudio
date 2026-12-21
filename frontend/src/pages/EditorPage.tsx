import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  Code2,
  Eye,
  EyeOff,
  LayoutTemplate,
  Save,
  Terminal,
  Trash2,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LivePreview } from '@/components/snippets/LivePreview';
import { Button, buttonClasses } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { useDebounce } from '@/hooks/useUtils';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { languageUi, SNIPPET_LANGUAGES } from '@/lib/languages';
import type { SandboxMessage } from '@/lib/sandbox';
import { COMPONENT_TEMPLATE, SNIPPET_TEMPLATE } from '@/lib/templates';
import type { SnippetDraft, SnippetKind } from '@/lib/types';

// Monaco is ~3 MB: load it only when the editor route is visited (code splitting).
const CodeEditor = lazy(() => import('@/components/editor/CodeEditor'));

type Pane = 'html' | 'css' | 'js' | 'code';

function emptyDraft(kind: SnippetKind): SnippetDraft {
  return kind === 'COMPONENT'
    ? {
        kind,
        title: 'Untitled component',
        description: '',
        language: 'html',
        framework: 'vanilla',
        tags: [],
        code: '',
        isPublic: true,
        ...COMPONENT_TEMPLATE,
      }
    : {
        kind,
        title: 'Untitled snippet',
        description: '',
        language: 'typescript',
        framework: null,
        tags: [],
        code: SNIPPET_TEMPLATE,
        html: '',
        css: '',
        js: '',
        isPublic: true,
      };
}

/**
 * Live Sandbox Editor for creating (`/new?kind=`) and editing (`/s/:id/edit`) snippets.
 *
 * Layout: Monaco on the left (tabs per pane), live sandboxed preview on the right (components)
 * with a captured console, separated by a draggable divider. The preview re-renders 400 ms after
 * the last keystroke (debounce) so typing stays smooth. Ctrl/Cmd+S saves.
 */
export default function EditorPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isLoading: authLoading } = useAuth();
  const isEdit = Boolean(id);

  const [draft, setDraft] = useState<SnippetDraft>(() =>
    emptyDraft((params.get('kind') as SnippetKind) ?? 'COMPONENT'),
  );
  const [pane, setPane] = useState<Pane>(draft.kind === 'COMPONENT' ? 'html' : 'code');
  const [message, setMessage] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [logs, setLogs] = useState<SandboxMessage[]>([]);
  const [split, setSplit] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);

  const existing = useQuery({
    queryKey: ['snippet', id],
    queryFn: () => api.snippets.get(id as string),
    enabled: isEdit,
  });
  useEffect(() => {
    if (existing.data) {
      const s = existing.data;
      setDraft({
        kind: s.kind,
        title: s.title,
        description: s.description,
        language: s.language,
        framework: s.framework,
        tags: s.tags,
        code: s.code,
        html: s.html,
        css: s.css,
        js: s.js,
        isPublic: s.isPublic,
      });
      setPane(s.kind === 'COMPONENT' ? 'html' : 'code');
    }
  }, [existing.data]);

  const update = <K extends keyof SnippetDraft>(key: K, value: SnippetDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const switchKind = (kind: SnippetKind) => {
    setDraft(emptyDraft(kind));
    setPane(kind === 'COMPONENT' ? 'html' : 'code');
  };

  const save = useMutation({
    mutationFn: () =>
      isEdit
        ? api.snippets.update(id as string, { ...draft, message: message || undefined })
        : api.snippets.create(draft),
    onSuccess: (s) => {
      toast(isEdit ? `Saved as v${s.currentVersion}` : 'Published!');
      navigate(`/s/${s.id}`);
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : 'Save failed', 'error'),
  });
  const saveRef = useRef(save.mutate);
  saveRef.current = save.mutate;
  const onSave = useCallback(() => saveRef.current(), []);

  // Debounced source for the preview; the console is cleared on each re-render.
  // The object must be memoised: a new object on every render would restart the debounce forever.
  const source = useMemo(
    () => ({ html: draft.html, css: draft.css, js: draft.js }),
    [draft.html, draft.css, draft.js],
  );
  const previewSource = useDebounce(source, 400);
  useEffect(() => setLogs([]), [previewSource]);
  const onConsole = useCallback((m: SandboxMessage) => setLogs((l) => [...l.slice(-49), m]), []);

  // Draggable divider: translate mouse X into a percentage of the container width.
  const startDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const onMove = (ev: MouseEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) setSplit(Math.min(75, Math.max(25, ((ev.clientX - rect.left) / rect.width) * 100)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <EmptyState
          icon={Code2}
          title="Sign in to create"
          hint="You need an account to publish snippets and components."
          action={
            <Link
              to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
              className={buttonClasses('primary')}
            >
              Sign in
            </Link>
          }
        />
      </div>
    );
  }
  if (isEdit && existing.data && user && existing.data.author.id !== user.id) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <EmptyState
          icon={Code2}
          title="Only the author can edit this snippet"
          hint="Fork it to get your own editable copy."
          action={
            <Link to={`/s/${id}`} className={buttonClasses('primary')}>
              Back to snippet
            </Link>
          }
        />
      </div>
    );
  }

  const isComponent = draft.kind === 'COMPONENT';
  const panes: Pane[] = isComponent ? ['html', 'css', 'js'] : ['code'];
  const monacoLang =
    pane === 'code' ? languageUi(draft.language).monaco : pane === 'js' ? 'javascript' : pane;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col lg:h-screen">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface/70 px-4 py-2.5 backdrop-blur">
        {!isEdit && (
          <div className="flex rounded-lg border border-line bg-canvas p-0.5">
            {(['COMPONENT', 'SNIPPET'] as SnippetKind[]).map((k) => (
              <button
                key={k}
                onClick={() => switchKind(k)}
                className={cn(
                  'flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted',
                  draft.kind === k && 'bg-elevated text-fg',
                )}
              >
                {k === 'COMPONENT' ? (
                  <LayoutTemplate className="h-3.5 w-3.5 text-pink" />
                ) : (
                  <Code2 className="h-3.5 w-3.5 text-cyan" />
                )}
                {k === 'COMPONENT' ? 'Component' : 'Snippet'}
              </button>
            ))}
          </div>
        )}
        <input
          value={draft.title}
          onChange={(e) => update('title', e.target.value)}
          maxLength={120}
          className="h-8 min-w-[180px] flex-1 rounded-md bg-transparent px-2 text-[15px] font-semibold outline-none hover:bg-elevated focus:bg-elevated"
          aria-label="Title"
        />
        {!isComponent && (
          <select
            value={draft.language}
            onChange={(e) => update('language', e.target.value)}
            className="input h-8 w-auto py-0"
            aria-label="Language"
          >
            {SNIPPET_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        )}
        <Button size="sm" variant="ghost" onClick={() => update('isPublic', !draft.isPublic)}>
          {draft.isPublic ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {draft.isPublic ? 'Public' : 'Private'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setShowDetails((s) => !s)}
          aria-expanded={showDetails}
        >
          Details{' '}
          <ChevronDown
            className={cn('h-3.5 w-3.5 transition-transform', showDetails && 'rotate-180')}
          />
        </Button>
        {isEdit && (
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Version note (optional)"
            maxLength={200}
            className="input h-8 w-52"
          />
        )}
        <Button size="sm" variant="primary" onClick={onSave} loading={save.isPending}>
          {!save.isPending && <Save className="h-3.5 w-3.5" />}{' '}
          {isEdit ? 'Save version' : 'Publish'}
        </Button>
      </div>

      {showDetails && (
        <div className="grid animate-fade-in gap-3 border-b border-line bg-surface/50 px-4 py-3 md:grid-cols-[2fr_1fr_1fr]">
          <textarea
            value={draft.description}
            onChange={(e) => update('description', e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="What does it do? Why is it cool?"
            className="input h-auto resize-none py-2"
          />
          <input
            value={draft.tags.join(', ')}
            onChange={(e) =>
              update(
                'tags',
                e.target.value
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean),
              )
            }
            placeholder="Tags: button, neon, css"
            className="input"
          />
          <input
            value={draft.framework ?? ''}
            onChange={(e) => update('framework', e.target.value || null)}
            placeholder="Framework (react, tailwind…)"
            className="input"
          />
        </div>
      )}

      {/* Split view */}
      <div ref={containerRef} className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div
          className="flex min-h-[300px] min-w-0 flex-col md:min-h-0"
          style={{ flexBasis: isComponent ? `${split}%` : '100%' }}
        >
          <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line bg-surface px-2">
            {panes.map((p) => (
              <button
                key={p}
                onClick={() => setPane(p)}
                className={cn(
                  'flex h-7 items-center gap-1.5 rounded-md px-3 font-mono text-xs text-muted',
                  pane === p && 'bg-elevated text-fg',
                )}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    background:
                      p === 'code'
                        ? languageUi(draft.language).color
                        : languageUi(p === 'js' ? 'javascript' : p).color,
                  }}
                />
                {p === 'code' ? `main.${languageUi(draft.language).extension}` : `index.${p}`}
              </button>
            ))}
            <span className="ml-auto pr-2 text-[11px] text-subtle">Ctrl+S to save</span>
          </div>
          <div className="min-h-0 flex-1">
            <Suspense fallback={<div className="skeleton h-full w-full rounded-none" />}>
              <CodeEditor
                key={pane}
                value={draft[pane]}
                language={monacoLang}
                onChange={(v) => update(pane, v)}
                onSave={onSave}
              />
            </Suspense>
          </div>
        </div>

        {isComponent && (
          <>
            <div
              onMouseDown={startDrag}
              className="hidden w-1.5 shrink-0 cursor-col-resize bg-line/60 transition-colors hover:bg-accent/60 md:block"
              role="separator"
              aria-orientation="vertical"
            />
            <div className="flex min-h-[360px] min-w-0 flex-1 flex-col border-t border-line md:border-t-0">
              <div className="min-h-0 flex-1">
                <LivePreview source={previewSource} onConsole={onConsole} />
              </div>
              <div className="h-36 shrink-0 border-t border-line bg-surface">
                <div className="flex h-8 items-center gap-2 border-b border-line px-3 text-xs text-muted">
                  <Terminal className="h-3.5 w-3.5" /> Console{' '}
                  <span className="text-subtle">{logs.length}</span>
                  <button
                    onClick={() => setLogs([])}
                    className="ml-auto rounded p-1 hover:bg-elevated"
                    aria-label="Clear console"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <div className="h-28 overflow-y-auto px-3 py-1.5 font-mono text-[11.5px]">
                  {logs.length === 0 && (
                    <p className="text-subtle">console.log output from the sandbox appears here.</p>
                  )}
                  {logs.map((l, i) => (
                    <div
                      key={i}
                      className={cn(
                        'border-b border-line/40 py-0.5',
                        l.type === 'error' && 'text-danger',
                        l.type === 'warn' && 'text-[#eab308]',
                      )}
                    >
                      <span className="mr-2 text-subtle">›</span>
                      {l.args.join(' ')}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
