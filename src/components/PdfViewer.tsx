import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Document, Page } from 'react-pdf';
import { selectActiveSelection, usePdfStore } from '../store/pdfStore';
import { extractTextFromRect, findPhrase, type PageLike, type DocLike } from '../lib/pdfSelection';
import type { Selection } from '../types';

interface PdfViewerProps {
  pageWidth?: number;
  /**
   * Marker phrase the "AI" looks for in the document to produce its initial
   * suggestion. Swap this out for a real API call later.
   */
  aiMarkerPhrase: string;
}

interface PageInfo {
  proxy: PageLike;
  nativeWidth: number;  // in PDF points (scale 1)
  nativeHeight: number;
}

export function PdfViewer({ pageWidth = 820, aiMarkerPhrase }: PdfViewerProps) {
  const fileUrl = usePdfStore((s) => s.fileUrl);
  const selectionMode = usePdfStore((s) => s.selectionMode);
  const active = usePdfStore(selectActiveSelection);
  const scrollToken = usePdfStore((s) => s.scrollToken);
  const setAiSelection = usePdfStore((s) => s.setAiSelection);
  const setManualSelection = usePdfStore((s) => s.setManualSelection);
  const selectionModeRef = useRef(selectionMode);
  selectionModeRef.current = selectionMode;

  const [numPages, setNumPages] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const pageInfoRef = useRef<Map<number, PageInfo>>(new Map());
  const pageElsRef = useRef<Map<number, HTMLDivElement | null>>(new Map());
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfRef = useRef<DocLike | null>(null);

  // Stable file prop — passing a fresh object on every render makes react-pdf reload the file.
  const fileOption = useMemo(() => ({ url: fileUrl }), [fileUrl]);

  const handleDocLoad = useCallback(
    async (pdf: DocLike) => {
      pdfRef.current = pdf;
      setNumPages(pdf.numPages);

      // Only seed the AI suggestion if we don't already have one (it's ephemeral)
      // or a persisted manual override. We always recompute AI on load since it's
      // derived from the document.
      try {
        const hit = await findPhrase(pdf, aiMarkerPhrase);
        setAiSelection(hit);
      } catch (err) {
        console.error('AI marker search failed', err);
        setAiSelection(null);
      }
    },
    [aiMarkerPhrase, setAiSelection],
  );

  const handlePageLoad = useCallback((page: PageLike) => {
    const vp = page.getViewport({ scale: 1 });
    const idx = (page.pageNumber ?? 1) - 1;
    pageInfoRef.current.set(idx, {
      proxy: page,
      nativeWidth: vp.width,
      nativeHeight: vp.height,
    });
  }, []);

  // Scroll to the active selection whenever scrollToken bumps.
  useEffect(() => {
    if (!active) return;
    const el = pageElsRef.current.get(active.pageIndex);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Small delay so the flash animation starts after the scroll begins.
    const t = setTimeout(() => setFlashKey((k) => k + 1), 120);
    return () => clearTimeout(t);
  }, [scrollToken, active]);

  const onRectDrawn = useCallback(
    async (pageIndex: number, pdfRect: Selection['rect']) => {
      const info = pageInfoRef.current.get(pageIndex);
      if (!info) return;
      const { text } = await extractTextFromRect(info.proxy, pdfRect);
      setManualSelection({
        source: 'manual',
        pageIndex,
        rect: pdfRect,
        text: text || '(no text found in selected area)',
        label: 'Manual override',
      });
    },
    [setManualSelection],
  );

  /**
   * Native text-selection override — the thing people actually try first.
   * When the user highlights text with the mouse inside a PDF page's text
   * layer, take over on mouseup: compute the bounding rect in PDF coords,
   * persist the selection, and clear the DOM selection so our blue highlight
   * reads cleanly.
   *
   * Skipped while in rect-drag mode — the capture layer is above the text
   * layer there, so this handler wouldn't fire anyway, but we also bail
   * defensively.
   */
  const handleTextSelection = useCallback(() => {
    if (selectionModeRef.current) return;
    // Defer a tick so the browser finalizes the selection.
    window.setTimeout(() => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
      const text = sel.toString().replace(/\s+/g, ' ').trim();
      if (!text) return;

      const range = sel.getRangeAt(0);
      const container = scrollContainerRef.current;
      if (!container || !container.contains(range.commonAncestorContainer)) return;

      const startNode =
        range.startContainer.nodeType === Node.ELEMENT_NODE
          ? (range.startContainer as HTMLElement)
          : range.startContainer.parentElement;
      const pageEl = startNode?.closest<HTMLElement>('[data-page-index]');
      if (!pageEl) return;

      const pageIndex = Number(pageEl.dataset.pageIndex);
      const info = pageInfoRef.current.get(pageIndex);
      if (!info) return;

      const pageRect = pageEl.getBoundingClientRect();
      const clientRect = range.getBoundingClientRect();
      if (clientRect.width < 2 || clientRect.height < 2) return;

      const scale = pageWidth / info.nativeWidth;
      const leftPx = clientRect.left - pageRect.left;
      const topPx = clientRect.top - pageRect.top;

      const pdfRect = {
        x: leftPx / scale,
        y: info.nativeHeight - (topPx + clientRect.height) / scale,
        width: clientRect.width / scale,
        height: clientRect.height / scale,
      };

      setManualSelection({
        source: 'manual',
        pageIndex,
        rect: pdfRect,
        text,
        label: 'Manual selection',
      });
      sel.removeAllRanges();
    }, 0);
  }, [pageWidth, setManualSelection]);

  return (
    <div
      ref={scrollContainerRef}
      onMouseUp={handleTextSelection}
      className="h-full w-full overflow-auto bg-slate-200 p-6"
    >
      <Document
        file={fileOption}
        onLoadSuccess={handleDocLoad}
        loading={<CenterMsg>Loading PDF…</CenterMsg>}
        error={<CenterMsg error>Failed to load PDF.</CenterMsg>}
        className="flex flex-col items-center gap-6"
      >
        {Array.from({ length: numPages }, (_, i) => (
          <PageFrame
            key={i}
            pageIndex={i}
            pageWidth={pageWidth}
            selectionMode={selectionMode}
            activeSelection={active && active.pageIndex === i ? active : null}
            flashKey={flashKey}
            pageInfoRef={pageInfoRef}
            assignEl={(el) => pageElsRef.current.set(i, el)}
            onPageLoad={handlePageLoad}
            onRectDrawn={onRectDrawn}
          />
        ))}
      </Document>
    </div>
  );
}

interface PageFrameProps {
  pageIndex: number;
  pageWidth: number;
  selectionMode: boolean;
  activeSelection: Selection | null;
  flashKey: number;
  pageInfoRef: React.MutableRefObject<Map<number, PageInfo>>;
  assignEl: (el: HTMLDivElement | null) => void;
  onPageLoad: (page: PageLike) => void;
  onRectDrawn: (pageIndex: number, rect: Selection['rect']) => void;
}

function PageFrame({
  pageIndex,
  pageWidth,
  selectionMode,
  activeSelection,
  flashKey,
  pageInfoRef,
  assignEl,
  onPageLoad,
  onRectDrawn,
}: PageFrameProps) {
  const pageWrapperRef = useRef<HTMLDivElement | null>(null);
  const [dragPxRect, setDragPxRect] = useState<null | {
    left: number;
    top: number;
    width: number;
    height: number;
  }>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const info = pageInfoRef.current.get(pageIndex);
  const scale = info ? pageWidth / info.nativeWidth : 1;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!selectionMode) return;
    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();
    target.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    setDragPxRect({ left: dragStartRef.current.x, top: dragStartRef.current.y, width: 0, height: 0 });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = Math.min(Math.max(e.clientX - rect.left, 0), rect.width);
    const cy = Math.min(Math.max(e.clientY - rect.top, 0), rect.height);
    setDragPxRect({
      left: Math.min(start.x, cx),
      top: Math.min(start.y, cy),
      width: Math.abs(cx - start.x),
      height: Math.abs(cy - start.y),
    });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    const pxRect = dragPxRect;
    setDragPxRect(null);
    if (!start || !pxRect || !info) return;
    // Ignore trivial drags (treat as accidental clicks)
    if (pxRect.width < 6 || pxRect.height < 6) return;

    const pdfRect = {
      x: pxRect.left / scale,
      y: info.nativeHeight - (pxRect.top + pxRect.height) / scale,
      width: pxRect.width / scale,
      height: pxRect.height / scale,
    };
    onRectDrawn(pageIndex, pdfRect);
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
  };

  // Convert stored PDF rect into absolute CSS rect for the overlay.
  const overlayStyle = (() => {
    if (!activeSelection || !info) return null;
    const r = activeSelection.rect;
    return {
      left: r.x * scale,
      top: (info.nativeHeight - (r.y + r.height)) * scale,
      width: r.width * scale,
      height: r.height * scale,
    } as React.CSSProperties;
  })();

  return (
    <div
      ref={(el) => {
        pageWrapperRef.current = el;
        assignEl(el);
      }}
      data-page-index={pageIndex}
      className="relative shadow-lg ring-1 ring-slate-300 bg-white"
      style={{ width: pageWidth }}
    >
      <div className="absolute -left-10 top-2 select-none text-xs text-slate-500 font-mono">
        p.{pageIndex + 1}
      </div>

      <Page
        pageIndex={pageIndex}
        width={pageWidth}
        onLoadSuccess={onPageLoad}
        renderTextLayer
        renderAnnotationLayer={false}
      />

      {overlayStyle && (
        <div
          key={flashKey /* restart the flash animation on scroll */}
          className={`pdf-highlight ${
            activeSelection!.source === 'ai' ? 'pdf-highlight--ai' : 'pdf-highlight--manual'
          } pdf-highlight--flash`}
          style={overlayStyle}
        />
      )}

      {selectionMode && (
        <div
          className="pdf-capture"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {dragPxRect && (
            <div
              className="pdf-drag-rect"
              style={{
                left: dragPxRect.left,
                top: dragPxRect.top,
                width: dragPxRect.width,
                height: dragPxRect.height,
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function CenterMsg({ children, error }: { children: React.ReactNode; error?: boolean }) {
  return (
    <div className={`p-8 text-sm ${error ? 'text-red-600' : 'text-slate-500'}`}>{children}</div>
  );
}
