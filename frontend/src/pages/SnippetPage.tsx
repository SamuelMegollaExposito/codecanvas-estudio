import { useMutation, useQuery } from '@tanstack/react-query';
import { Eye, GitFork, Lock, Pencil, Trash2, Tag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CodeBlock } from '@/components/snippets/CodeBlock';
import { Comments } from '@/components/snippets/Comments';
import { LivePreview } from '@/components/snippets/LivePreview';
import {
  BookmarkButton,
  CopyButton,
  DownloadButton,
  ForkButton,
  LikeButton,
} from '@/components/snippets/SnippetActions';
import { VersionHistory } from '@/components/snippets/VersionHistory';
import { Avatar } from '@/components/ui/Avatar';
import { KindBadge, LanguageBadge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { compactNumber, timeAgo } from '@/lib/format';
import type { SnippetVersion } from '@/lib/types';

type Pane = 'html' | 'css' | 'js';

/** Snippet detail: header, actions, live preview or code, version history and comments. */
export default function SnippetPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [pane, setPane] = useState<Pane>('html');
  const [version, setVersion] = useState<SnippetVersion | null>(null);

  const query = useQuery({ queryKey: ['snippet', id], queryFn: () => api.snippets.get(id) });
  const remove = useMutation({
    mutationFn: () => api.snippets.remove(id),
    onSuccess: () => {
      toast('Snippet deleted');
      navigate('/');
    },
  });

  const s = query.data;
  // When an old version is selected, show its content instead of the current one.
  const content = useMemo(
    () =>
      s
        ? {
            html: version?.html ?? s.html,
            css: version?.css ?? s.css,
            js: version?.js ?? s.js,
            code: version?.code ?? s.code,
          }
        : null,
    [s, version],
  );

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-10 sm:px-6 lg:px-10">
        <div className="skeleton h-8 w-1/3" />
        <div className="skeleton h-4 w-1/2" />
        <div className="skeleton h-[480px] w-full rounded-2xl" />
      </div>
    );
  }
  if (!s || !content) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          icon={Lock}
          title="Snippet not found"
          hint="It may have been deleted or it is private."
        />
      </div>
    );
  }

  const isOwner = user?.id === s.author.id;
  const isComponent = s.kind === 'COMPONENT';
  const paneCode = { html: content.html, css: content.css, js: content.js }[pane];
  const copyText = isComponent ? paneCode : content.code;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
      {/* Header */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <KindBadge kind={s.kind} />
            <LanguageBadge language={s.language} />
            {s.framework && <span className="text-xs text-subtle">{s.framework}</span>}
            {!s.isPublic && (
              <span className="inline-flex items-center gap-1 text-xs text-subtle">
                <Lock className="h-3 w-3" /> Private
              </span>
            )}
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">{s.title}</h1>
          {s.description && (
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">{s.description}</p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <Link to={`/u/${s.author.username}`} className="flex items-center gap-2 hover:text-fg">
              <Avatar user={s.author} size="sm" />
              <span className="font-medium text-fg">{s.author.displayName}</span>
              <span className="text-subtle">@{s.author.username}</span>
            </Link>
            <span className="text-subtle">{timeAgo(s.createdAt)}</span>
            <span className="flex items-center gap-1 text-subtle">
              <Eye className="h-3.5 w-3.5" /> {compactNumber(s.viewCount)} views
            </span>
            {s.forkedFrom && (
              <Link
                to={`/s/${s.forkedFrom.id}`}
                className="flex items-center gap-1 text-subtle hover:text-accent"
              >
                <GitFork className="h-3.5 w-3.5" /> forked from @{s.forkedFrom.author.username}/
                {s.forkedFrom.title}
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LikeButton snippet={s} />
          <BookmarkButton snippet={s} />
          <ForkButton snippet={s} />
          <CopyButton text={copyText} />
          <DownloadButton snippet={s} />
          {isOwner && (
            <>
              <Link to={`/s/${s.id}/edit`} className={buttonClasses('primary', 'sm')}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Link>
              <Button
                size="icon"
                variant="danger"
                aria-label="Delete snippet"
                onClick={() =>
                  confirm('Delete this snippet and its history? This cannot be undone.') &&
                  remove.mutate()
                }
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>

      {version && (
        <div className="mt-6 flex items-center justify-between rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm">
          <span>
            Viewing <b>v{version.version}</b> · {version.message}
          </span>
          <button
            onClick={() => setVersion(null)}
            className="font-medium text-accent hover:underline"
          >
            Back to current
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          {isComponent && (
            <div className="h-[460px] overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
              <LivePreview source={content} />
            </div>
          )}
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="flex h-11 items-center justify-between border-b border-line px-2">
              {isComponent ? (
                <div className="flex gap-1">
                  {(['html', 'css', 'js'] as Pane[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPane(p)}
                      className={cn(
                        'h-8 rounded-md px-3 font-mono text-xs uppercase text-muted',
                        pane === p && 'bg-elevated text-fg',
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="px-3 font-mono text-xs text-muted">
                  {s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
                </span>
              )}
              <span className="px-3 font-mono text-[11px] text-subtle">
                v{version?.version ?? s.currentVersion}
              </span>
            </div>
            <CodeBlock
              code={(isComponent ? paneCode : content.code) || '// empty'}
              language={isComponent ? (pane === 'js' ? 'javascript' : pane) : s.language}
              lineNumbers
              className="max-h-[560px] p-4"
            />
          </div>
          <Comments snippet={s} />
        </div>

        <aside className="space-y-6">
          <VersionHistory
            snippet={s}
            isOwner={isOwner}
            selected={version?.version ?? null}
            onSelect={setVersion}
          />
          {s.tags.length > 0 && (
            <section className="rounded-2xl border border-line bg-surface p-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Tag className="h-4 w-4 text-pink" /> Tags
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {s.tags.map((t) => (
                  <Link
                    key={t}
                    to={`/search?q=${encodeURIComponent(t)}`}
                    className="rounded-md border border-line bg-elevated/60 px-2 py-0.5 text-xs text-muted hover:text-fg"
                  >
                    #{t}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
