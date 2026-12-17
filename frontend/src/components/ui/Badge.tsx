import { Code2, LayoutTemplate } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { languageUi } from '@/lib/languages';
import type { SnippetKind } from '@/lib/types';

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] items-center gap-1 rounded-md border border-line bg-elevated/60 px-1.5 text-[11px] font-medium text-muted',
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Language pill with its brand-coloured dot. */
export function LanguageBadge({ language }: { language: string }) {
  const meta = languageUi(language);
  return (
    <Badge>
      <span className="h-2 w-2 rounded-full" style={{ background: meta.color }} />
      {meta.label}
    </Badge>
  );
}

export function KindBadge({ kind }: { kind: SnippetKind }) {
  return kind === 'COMPONENT' ? (
    <Badge className="border-accent/30 bg-accent/10 text-accent">
      <LayoutTemplate className="h-3 w-3" /> Component
    </Badge>
  ) : (
    <Badge className="border-cyan/30 bg-cyan/10 text-cyan">
      <Code2 className="h-3 w-3" /> Snippet
    </Badge>
  );
}
