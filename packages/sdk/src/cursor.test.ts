import { describe, expect, it, vi } from 'vitest';

import { collectCursor, paginateCursor } from './cursor';

describe('paginateCursor', () => {
  it('walks pages until next_cursor is null', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        items: [{ id: '1' }, { id: '2' }],
        next_cursor: 'c1',
      })
      .mockResolvedValueOnce({
        items: [{ id: '3' }],
        next_cursor: 'c2',
      })
      .mockResolvedValueOnce({
        items: [{ id: '4' }],
        next_cursor: null,
      });

    const ids: string[] = [];
    for await (const item of paginateCursor<{ id: string }>({ fetchPage })) {
      ids.push(item.id);
    }

    expect(ids).toEqual(['1', '2', '3', '4']);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage.mock.calls[0]?.[0]).toBeUndefined();
    expect(fetchPage.mock.calls[1]?.[0]).toBe('c1');
    expect(fetchPage.mock.calls[2]?.[0]).toBe('c2');
  });

  it('respects maxPages cap', async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      items: [{ id: 'x' }],
      next_cursor: 'always-more',
    });
    const ids: string[] = [];
    for await (const item of paginateCursor<{ id: string }>({
      fetchPage,
      maxPages: 3,
    })) {
      ids.push(item.id);
    }
    expect(ids).toHaveLength(3);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('handles an empty first page', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [], next_cursor: null });
    const ids: string[] = [];
    for await (const item of paginateCursor<{ id: string }>({ fetchPage })) {
      ids.push(item.id);
    }
    expect(ids).toEqual([]);
  });

  it('propagates fetcher errors without retry', async () => {
    const fetchPage = vi.fn().mockRejectedValue(new Error('502 from upstream'));
    await expect(
      (async () => {
        for await (const _ of paginateCursor({ fetchPage })) {
          // never reached
        }
      })(),
    ).rejects.toThrow('502 from upstream');
  });
});

describe('collectCursor', () => {
  it('drains all items into an array', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: ['a', 'b'], next_cursor: 'c1' })
      .mockResolvedValueOnce({ items: ['c'], next_cursor: null });
    const items = await collectCursor<string>({ fetchPage });
    expect(items).toEqual(['a', 'b', 'c']);
  });
});
