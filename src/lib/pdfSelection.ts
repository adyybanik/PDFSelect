import type { Selection } from '../types';

/**
 * Structural types so these helpers accept any compatible PDFPageProxy /
 * PDFDocumentProxy — including the one react-pdf bundles (which drifts from
 * whatever pdfjs-dist version we have installed directly).
 */
interface PageLike {
  pageNumber?: number;
  getTextContent: () => Promise<{ items: readonly unknown[] }>;
  getViewport: (p: { scale: number }) => { width: number; height: number };
}
interface DocLike {
  numPages: number;
  getPage: (n: number) => Promise<PageLike>;
}
export type { PageLike, DocLike };

/**
 * Each text item as we care about it — a rectangle in PDF page coords + the
 * string. pdfjs gives us transform = [a, b, c, d, e, f] (affine matrix). For
 * typical western text: (e, f) is the origin point (baseline, left), `a` is
 * font scale in x, and the item's `height` is the glyph box height.
 */
interface TextItemBox {
  str: string;
  hasEOL: boolean;
  /** x of left edge in PDF coords (bottom-left origin) */
  x: number;
  /** y of baseline in PDF coords */
  y: number;
  width: number;
  height: number;
}

async function getPageItems(page: PageLike): Promise<TextItemBox[]> {
  const content = await page.getTextContent();
  const items: TextItemBox[] = [];
  for (const raw of content.items as any[]) {
    if (typeof raw.str !== 'string') continue;
    const [, , , , e, f] = raw.transform as number[];
    items.push({
      str: raw.str,
      hasEOL: Boolean(raw.hasEOL),
      x: e,
      y: f,
      width: raw.width ?? 0,
      height: raw.height ?? 0,
    });
  }
  return items;
}

/**
 * Find a phrase (case-insensitive, whitespace-normalized) anywhere in the
 * document and return its rectangle on the page where it occurs. We scan the
 * concatenated page text, locate the substring, then take the union of the
 * bboxes of the text items that contributed those characters.
 *
 * This is how the "fake AI" picks a target — it's deterministic and survives
 * any regeneration of the sample PDF as long as the marker phrase stays.
 */
export async function findPhrase(
  pdf: DocLike,
  phrase: string,
): Promise<Selection | null> {
  const needle = normalize(phrase);
  if (!needle) return null;

  for (let pageIndex = 0; pageIndex < pdf.numPages; pageIndex++) {
    const page = await pdf.getPage(pageIndex + 1);
    const items = await getPageItems(page);

    // Build a flat normalized string + map from normalized index -> item index
    // and item-local character range.
    let flat = '';
    const charToItem: number[] = []; // for each char in `flat`, which item it belongs to
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const piece = it.str + (it.hasEOL ? ' ' : '');
      for (const ch of normalize(piece)) {
        flat += ch;
        charToItem.push(i);
      }
      // If the raw str ends without a trailing space but the next item
      // starts a new word, pdfjs leaves the gap to the caller; we err toward
      // separation by ensuring at least one space between items.
      if (!it.hasEOL && !piece.endsWith(' ') && flat.length && flat[flat.length - 1] !== ' ') {
        flat += ' ';
        charToItem.push(i);
      }
    }

    const idx = flat.indexOf(needle);
    if (idx === -1) continue;

    const firstItem = charToItem[idx];
    const lastItem = charToItem[idx + needle.length - 1];
    const slice = items.slice(firstItem, lastItem + 1);
    const rect = unionRect(slice);
    const text = slice.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();

    return {
      source: 'ai',
      pageIndex,
      rect,
      text: text || phrase,
      label: 'Material risk concentration',
    };
  }

  return null;
}

/**
 * Extract all text items whose bounding box overlaps the given rectangle
 * (page coords). Used by rectangle-drag selection. We sort results in
 * natural reading order (top-to-bottom, then left-to-right) before joining.
 */
export async function extractTextFromRect(
  page: PageLike,
  rect: { x: number; y: number; width: number; height: number },
): Promise<{ text: string; rect: typeof rect }> {
  const items = await getPageItems(page);
  const selRight = rect.x + rect.width;
  const selTop = rect.y + rect.height;

  const hits = items.filter((it) => {
    const itRight = it.x + it.width;
    const itTop = it.y + it.height;
    // axis-aligned intersection in PDF coords (y grows upward)
    return it.x < selRight && itRight > rect.x && it.y < selTop && itTop > rect.y;
  });

  if (hits.length === 0) return { text: '', rect };

  // Group by line (baseline y) with small tolerance, then sort lines top→bottom.
  const byLine = new Map<number, TextItemBox[]>();
  for (const h of hits) {
    const key = Math.round(h.y);
    const arr = byLine.get(key) ?? [];
    arr.push(h);
    byLine.set(key, arr);
  }
  const sortedLines = [...byLine.entries()]
    .sort((a, b) => b[0] - a[0]) // higher y first = top of page first
    .map(([, arr]) => arr.sort((a, b) => a.x - b.x));

  const text = sortedLines
    .map((line) => line.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

  return { text, rect };
}

function unionRect(items: TextItemBox[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const it of items) {
    minX = Math.min(minX, it.x);
    minY = Math.min(minY, it.y);
    maxX = Math.max(maxX, it.x + it.width);
    maxY = Math.max(maxY, it.y + it.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function normalize(s: string) {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}
