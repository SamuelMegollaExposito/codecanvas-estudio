/**
 * Converts free text typed by a user into a safe PostgreSQL `tsquery` string.
 *
 * @description `to_tsquery` has its own syntax (`&`, `|`, `!`, `:*`, parentheses) and throws on
 * malformed input such as `"c++ ("`. Instead of passing raw text we extract word tokens and build
 * the query ourselves:
 *   "react  hook!" → "react:* & hook:*"
 * Every term becomes a **prefix match** (`:*`), which gives "search as you type" behaviour,
 * and terms are AND-ed so each word narrows the result set.
 *
 * @param input - Raw search box text.
 * @param maxTerms - Upper bound of terms to keep the query cheap.
 * @returns The tsquery string, or `null` when the input has no searchable token.
 */
export function buildPrefixTsQuery(input: string, maxTerms = 8): string | null {
  const tokens = input
    .toLowerCase()
    .match(/[\p{L}\p{N}_]+/gu)
    ?.filter((t) => t.length > 0)
    .slice(0, maxTerms);
  if (!tokens || tokens.length === 0) return null;
  return tokens.map((t) => `${t}:*`).join(' & ');
}
