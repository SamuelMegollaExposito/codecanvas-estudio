import { FolderOpen, GitFork, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { languageUi } from '@/lib/languages';
import type { CollectionSummary } from '@/lib/types';

/** Collection tile: stacked "folder" look, item count and the languages it contains. */
export function CollectionCard({ collection }: { collection: CollectionSummary }) {
  return (
    <Link
      to={`/c/${collection.id}`}
      className="group relative block rounded-2xl border border-line bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-accent/40"
    >
      <div className="absolute inset-x-4 -top-1.5 h-3 rounded-t-xl border border-b-0 border-line bg-elevated/70" />
      <div className="flex items-start justify-between">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-accent/25 to-cyan/20 text-accent">
          <FolderOpen className="h-5 w-5" />
        </span>
        {!collection.isPublic && <Lock className="h-3.5 w-3.5 text-subtle" />}
      </div>
      <h3 className="mt-4 font-semibold tracking-tight group-hover:text-accent">
        {collection.name}
      </h3>
      {collection.description && (
        <p className="mt-1 line-clamp-2 text-[13px] text-muted">{collection.description}</p>
      )}
      <div className="mt-4 flex items-center justify-between text-xs text-muted">
        <span>
          {collection.itemCount} snippet{collection.itemCount === 1 ? '' : 's'}
        </span>
        <span className="flex -space-x-1">
          {collection.languages.map((l) => (
            <span
              key={l}
              className="h-3 w-3 rounded-full ring-2 ring-surface"
              style={{ background: languageUi(l).color }}
              title={languageUi(l).label}
            />
          ))}
        </span>
      </div>
      {collection.forkedFrom && (
        <p className="mt-3 flex items-center gap-1 text-[11px] text-subtle">
          <GitFork className="h-3 w-3" /> from @{collection.forkedFrom.owner.username}
        </p>
      )}
    </Link>
  );
}
