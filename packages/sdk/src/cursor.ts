/**
 * Cursors are opaque. Pass each page's `next_cursor` back unchanged until it
 * is null. Errors stop iteration; use `withRetry` in the page fetcher if needed.
 */

export interface CursorPage<T> {
  items: ReadonlyArray<T>;
  /** `null` when there's no more data; otherwise pass back as `cursor`. */
  next_cursor: string | null;
}

export interface PaginateCursorOptions<T> {
  /** Receives undefined on the first call, then the previous page's cursor. */
  fetchPage: (cursor: string | undefined) => Promise<CursorPage<T>>;
  /** Hard cap on pages walked (defense against runaway pagination). */
  maxPages?: number;
}

export async function* paginateCursor<T>(
  opts: PaginateCursorOptions<T>,
): AsyncGenerator<T, void, void> {
  const max = opts.maxPages ?? Infinity;
  let cursor: string | undefined = undefined;
  let pages = 0;
  while (pages < max) {
    const page = await opts.fetchPage(cursor);
    for (const item of page.items) yield item;
    pages += 1;
    if (page.next_cursor === null) return;
    cursor = page.next_cursor;
  }
}

/**
 * Collect only bounded lists. Use `for await` on larger results to avoid
 * holding every item in memory.
 */
export async function collectCursor<T>(
  opts: PaginateCursorOptions<T>,
): Promise<T[]> {
  const out: T[] = [];
  for await (const item of paginateCursor(opts)) out.push(item);
  return out;
}
