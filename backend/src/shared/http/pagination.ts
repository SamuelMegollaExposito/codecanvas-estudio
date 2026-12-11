import { z } from 'zod';

/** Response envelope for every cursor-paginated list. */
export interface CursorPage<T> {
  items: T[];
  /** Id to send back as `?cursor=` to fetch the next page, or `null` at the end. */
  nextCursor: string | null;
}

/** Query-string fragment shared by paginated endpoints. */
export const cursorQuerySchema = z.object({
  cursor: z.string().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

/**
 * Builds the Prisma arguments for keyset (cursor) pagination.
 *
 * @description Instead of `OFFSET n` (which scans and discards n rows and shifts when new rows
 * arrive), Prisma positions the query **at the row identified by the cursor** and skips it.
 * We ask for `limit + 1` rows: the extra row only tells us whether another page exists.
 *
 * @param cursor - Id of the last item of the previous page.
 * @param limit - Page size requested by the client.
 * @returns Spread-able `{ take, skip, cursor }` arguments.
 */
export function cursorArgs(cursor: string | undefined, limit: number) {
  return {
    take: limit + 1,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  };
}

/**
 * Splits the `limit + 1` rows returned by the database into a page and the next cursor.
 *
 * @param rows - Rows fetched with {@link cursorArgs}.
 * @param limit - Page size.
 * @returns The page envelope.
 */
export function toCursorPage<T extends { id: string }>(rows: T[], limit: number): CursorPage<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null };
}
