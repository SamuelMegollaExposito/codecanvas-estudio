import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { highlight } from '@/lib/highlight';
import { languageUi } from '@/lib/languages';

interface CodeBlockProps {
  code: string;
  language: string;
  /** Show only the first N lines (cards). */
  maxLines?: number;
  lineNumbers?: boolean;
  className?: string;
}

/**
 * Syntax-highlighted, read-only code. Renders plain monospace text immediately and swaps in the
 * Shiki HTML once it is ready, so there is no layout jump or blank state.
 *
 * Security note: `dangerouslySetInnerHTML` is safe here because the HTML is produced by Shiki,
 * which escapes the source code into text tokens; user input never becomes markup.
 */
export function CodeBlock({ code, language, maxLines, lineNumbers, className }: CodeBlockProps) {
  const source = maxLines ? code.split('\n').slice(0, maxLines).join('\n') : code;
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    highlight(source, languageUi(language).shiki)
      .then((h) => !cancelled && setHtml(h))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [source, language]);

  return (
    <div className={cn('overflow-auto', lineNumbers && 'code-lines', className)}>
      {html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre className="shiki">
          <code>{source}</code>
        </pre>
      )}
    </div>
  );
}
