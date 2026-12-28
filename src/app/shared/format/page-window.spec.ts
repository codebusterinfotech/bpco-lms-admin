// SW35: the page numbers under a long list.
import { pageWindow } from './page-window';

describe('SW35 page numbers under a list (admin app)', () => {
  const text = (page: number, total: number) => pageWindow(page, total).map((p) => p ?? '…').join(' ');

  it('PGN-F01 SW35: up to 7 pages show every number', () => {
    expect(text(1, 1)).toBe('1');
    expect(text(4, 7)).toBe('1 2 3 4 5 6 7');
  });

  it('PGN-F02 SW35: a long list shows the first, the last and the pages around the open one', () => {
    expect(text(1, 716)).toBe('1 2 3 4 5 … 716');
    expect(text(4, 716)).toBe('1 2 3 4 5 … 716');
    expect(text(5, 716)).toBe('1 … 4 5 6 … 716');
    expect(text(712, 716)).toBe('1 … 711 712 713 … 716');
    expect(text(713, 716)).toBe('1 … 712 713 714 715 716');
    expect(text(716, 716)).toBe('1 … 712 713 714 715 716');
  });

  it('PGN-F03 SW35: always 7 places on a long list, each page once, with the open page among them', () => {
    for (let page = 1; page <= 40; page++) {
      const shown = pageWindow(page, 40);
      const numbers = shown.filter((p) => p !== null);
      expect(shown.length).toBe(7);
      expect(numbers).toContain(page);
      expect(new Set(numbers).size).toBe(numbers.length);
    }
  });
});
