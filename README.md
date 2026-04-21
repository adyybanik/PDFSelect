# PDFSelect

A preview UI for AI-style PDF section extraction.

- An "AI" pre-extracts a section and highlights it in **yellow**.
- Click **Scroll to section** to jump to it — the highlight flashes.
- Disagree with the AI? Click **Select section manually**, drag a rectangle over the correct text, and the new selection replaces the AI one in **blue**.
- The side card always shows the currently active selection.
- Manual overrides persist in `localStorage` and survive a refresh.

There is no real AI yet — the extraction is simulated by searching the PDF for a marker phrase (`src/App.tsx`, `AI_MARKER`). The contract between the fake AI and the rest of the app is a `Selection` (`src/types.ts`). When you wire a real API, it only needs to return that shape.

## Stack

- Vite + React + TypeScript
- [`react-pdf`](https://github.com/wojtekmaj/react-pdf) on `pdfjs-dist` — page rendering, text layer, `getTextContent` for rect-based text extraction
- Zustand (with `persist` middleware) for state + `localStorage`
- Tailwind CSS

## Run

```bash
npm install
npm run generate-sample   # creates public/sample.pdf (only needed once)
npm run dev               # http://localhost:5173
```

## How it works

### Coordinate system

Highlights are stored in **PDF page coordinates** (origin bottom-left, same units pdfjs speaks). This is deliberate — zoom changes, reflows, and re-renders don't invalidate stored rectangles. The viewer converts to CSS pixels per-render using the page's native dimensions and current display scale (see `PdfViewer.tsx`, `PageFrame`).

### Rectangle selection

When selection mode is on, a transparent capture layer overlays the page. Pointer drags produce a rect in screen pixels, which is converted to PDF coords and fed to `extractTextFromRect` (`src/lib/pdfSelection.ts`). That function pulls `page.getTextContent()`, intersects each text item's bbox with the drag rect, groups hits by baseline (≈ line), and emits reading-order text.

### Persistence

`src/store/pdfStore.ts` uses Zustand's `persist` middleware with a `partialize` that only saves `{ fileUrl, manualSelection }`. The AI suggestion is always recomputed on load, while ephemeral UI state (selection mode, scroll tokens) stays in memory.

### Wiring a real AI later

Replace the `findPhrase` call in `PdfViewer.handleDocLoad` with your API call. The API just needs to return:

```ts
{
  pageIndex: number,             // 0-based
  rect: { x, y, width, height }, // in PDF page coords
  text: string,
  source: 'ai',
  label?: string,
}
```

Everything else — highlight rendering, scrolling, override flow — already works against that shape.

## Project layout

```
src/
  App.tsx               layout + AI marker phrase
  main.tsx              entry + pdfjs worker wiring
  types.ts              Selection type
  store/pdfStore.ts     Zustand store + localStorage
  lib/pdfSelection.ts   findPhrase + extractTextFromRect
  components/
    PdfViewer.tsx       Document/Page rendering, overlays, drag capture, scroll-to
    SelectionCard.tsx   side panel with active selection + controls
scripts/
  generate-sample-pdf.mjs   builds public/sample.pdf
```
