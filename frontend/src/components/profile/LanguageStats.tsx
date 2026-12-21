import { languageUi } from '@/lib/languages';

/**
 * Language distribution of a developer: a GitHub-style stacked bar plus a legend with
 * percentages. Pure CSS widths, no chart library needed for this shape.
 */
export function LanguageStats({
  languages,
}: {
  languages: Array<{ language: string; count: number }>;
}) {
  const total = languages.reduce((sum, l) => sum + l.count, 0);
  if (total === 0) return <p className="text-sm text-muted">No public snippets yet.</p>;

  return (
    <div>
      <div
        className="flex h-2.5 overflow-hidden rounded-full bg-elevated"
        role="img"
        aria-label="Language distribution"
      >
        {languages.map((l) => (
          <span
            key={l.language}
            className="h-full transition-all first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${(l.count / total) * 100}%`,
              background: languageUi(l.language).color,
            }}
            title={`${languageUi(l.language).label}: ${l.count}`}
          />
        ))}
      </div>
      <ul className="mt-4 space-y-2.5">
        {languages.map((l) => {
          const pct = Math.round((l.count / total) * 100);
          return (
            <li key={l.language} className="flex items-center gap-2.5 text-[13px]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: languageUi(l.language).color }}
              />
              <span className="w-24 font-medium">{languageUi(l.language).label}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated">
                <span
                  className="block h-full rounded-full opacity-80"
                  style={{ width: `${pct}%`, background: languageUi(l.language).color }}
                />
              </span>
              <span className="w-10 text-right tabular-nums text-muted">{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
