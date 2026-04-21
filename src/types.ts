export type SelectionSource = 'ai' | 'manual';

/**
 * A selection is a rectangle on a single PDF page, stored in *PDF page
 * coordinates* (origin bottom-left, same units the PDF itself uses). Storing
 * in page coords means zoom changes don't invalidate the highlight — we just
 * re-multiply by the current scale when drawing.
 */
export interface Selection {
  source: SelectionSource;
  pageIndex: number; // 0-based
  rect: { x: number; y: number; width: number; height: number };
  text: string;
  label?: string;
}
