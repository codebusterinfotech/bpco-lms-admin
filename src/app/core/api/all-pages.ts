// src/app/core/api/all-pages.ts

/** The most rows the API sends in one page for these lists (it caps page_size at 100). */
export const PAGE_MAX = 100;

/**
 * OP162: every row of a list the API sends one page at a time (the same idea as OP157's people
 * list). Page 1 first; the rest are asked for together and kept in page order.
 */
export async function allPages<T>(read: (page: number) => Promise<{ items: T[]; totalPages: number }>): Promise<T[]> {
  const first = await read(1);
  if (first.totalPages <= 1) return first.items;
  const rest = await Promise.all(Array.from({ length: first.totalPages - 1 }, (_, i) => read(i + 2)));
  return [...first.items, ...rest.flatMap((r) => r.items)];
}

/** The { data, pagination } lists (reports, manager lists, quiz attempts) in allPages form. */
export function dataPage<T>(res: { data: T[]; pagination: { total: number; page_size?: number; total_pages?: number } }): { items: T[]; totalPages: number } {
  const p = res.pagination;
  return { items: res.data, totalPages: p.total_pages ?? Math.ceil(p.total / (p.page_size || PAGE_MAX)) };
}
