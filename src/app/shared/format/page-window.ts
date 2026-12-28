// src/app/shared/format/page-window.ts

/**
 * SW35: the page numbers to show under a list, null where pages are left out ("…").
 * Up to 7 pages: all of them. More: always 7 places, so the buttons keep their position:
 * the first, the last and the pages around the open one.
 */
export function pageWindow(page: number, total: number): (number | null)[] {
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (total <= 7) return run(1, total);
  if (page <= 4) return [...run(1, 5), null, total];
  if (page >= total - 3) return [1, null, ...run(total - 4, total)];
  return [1, null, page - 1, page, page + 1, null, total];
}
