import { Eye, GitFork, Heart, Lock, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '@/components/ui/Avatar';
import { KindBadge, LanguageBadge } from '@/components/ui/Badge';
import { useInView } from '@/hooks/useUtils';
import { compactNumber, timeAgo } from '@/lib/format';
import type { Snippet } from '@/lib/types';
import { CodeBlock } from './CodeBlock';
import { PreviewThumbnail } from './LivePreview';

/**
 * Gallery card. Components show a *live* sandboxed thumbnail; code snippets show the first lines
 * highlighted with Shiki and a fade-out. The whole card is a link; the author link sits above it
 * with `relative z-10` so both are clickable (no nested <a> elements).
 */
export function SnippetCard({ snippet }: { snippet: Snippet }) {
  const [ref, inView] = useInView<HTMLDivElement>('300px');
  const isComponent = snippet.kind === 'COMPONENT';

  return (
    <article className="group relative mb-4 break-inside-avoid overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-glow">
      <Link to={`/s/${snippet.id}`} className="absolute inset-0 z-0" aria-label={snippet.title} />

      <div ref={ref} className="relative h-48 overflow-hidden border-b border-line bg-elevated/40">
        {isComponent ? (
          <PreviewThumbnail source={snippet} active={inView} />
        ) : (
          <>
            <CodeBlock
              code={snippet.code}
              language={snippet.language}
              maxLines={14}
              className="h-full p-4"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" />
          </>
        )}
        <div className="pointer-events-none absolute left-3 top-3 flex gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
          <KindBadge kind={snippet.kind} />
        </div>
        {!snippet.isPublic && (
          <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-md bg-black/60 text-white">
            <Lock className="h-3 w-3" />
          </span>
        )}
      </div>

      <div className="pointer-events-none relative p-4">
        <h3 className="line-clamp-1 font-semibold tracking-tight transition-colors group-hover:text-accent">
          {snippet.title}
        </h3>
        {snippet.description && (
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted">
            {snippet.description}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <LanguageBadge language={snippet.language} />
          {snippet.framework && (
            <span className="text-[11px] leading-[22px] text-subtle">· {snippet.framework}</span>
          )}
          {snippet.forkedFrom && (
            <span className="inline-flex items-center gap-1 text-[11px] leading-[22px] text-subtle">
              <GitFork className="h-3 w-3" /> fork
            </span>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-muted">
          <Link
            to={`/u/${snippet.author.username}`}
            className="pointer-events-auto relative z-10 flex items-center gap-2 hover:text-fg"
          >
            <Avatar user={snippet.author} size="xs" />
            <span className="max-w-[110px] truncate">{snippet.author.displayName}</span>
            <span className="text-subtle">· {timeAgo(snippet.createdAt)}</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Heart
                className={snippet.likedByMe ? 'h-3.5 w-3.5 fill-pink text-pink' : 'h-3.5 w-3.5'}
              />
              {compactNumber(snippet.likeCount)}
            </span>
            <span className="flex items-center gap-1">
              <GitFork className="h-3.5 w-3.5" />
              {compactNumber(snippet.forkCount)}
            </span>
            <span className="hidden items-center gap-1 sm:flex">
              <MessageSquare className="h-3.5 w-3.5" />
              {compactNumber(snippet.commentCount)}
            </span>
            <span className="hidden items-center gap-1 2xl:flex">
              <Eye className="h-3.5 w-3.5" />
              {compactNumber(snippet.viewCount)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Masonry layout with CSS multi-columns: cards keep their natural height, no JS measuring. */
export function SnippetGrid({
  snippets,
  columns = 'sm:columns-2 xl:columns-3',
}: {
  snippets: Snippet[];
  columns?: string;
}) {
  return (
    <div className={`columns-1 gap-4 ${columns}`}>
      {snippets.map((s) => (
        <SnippetCard key={s.id} snippet={s} />
      ))}
    </div>
  );
}
