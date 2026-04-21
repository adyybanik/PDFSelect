import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Selection } from '../types';

interface PdfState {
  fileUrl: string;
  aiSelection: Selection | null;
  manualSelection: Selection | null;
  selectionMode: boolean;
  scrollToken: number; // bump to trigger scroll-to-active in viewer

  setFileUrl: (url: string) => void;
  setAiSelection: (s: Selection | null) => void;
  setManualSelection: (s: Selection | null) => void;
  clearManual: () => void;
  toggleSelectionMode: (on?: boolean) => void;
  requestScrollToActive: () => void;
}

export const usePdfStore = create<PdfState>()(
  persist(
    (set) => ({
      fileUrl: '/sample.pdf',
      aiSelection: null,
      manualSelection: null,
      selectionMode: false,
      scrollToken: 0,

      setFileUrl: (url) =>
        set({ fileUrl: url, aiSelection: null, manualSelection: null }),
      setAiSelection: (s) => set({ aiSelection: s }),
      setManualSelection: (s) =>
        set({ manualSelection: s, selectionMode: false }),
      clearManual: () => set({ manualSelection: null }),
      toggleSelectionMode: (on) =>
        set((st) => ({ selectionMode: on ?? !st.selectionMode })),
      requestScrollToActive: () =>
        set((st) => ({ scrollToken: st.scrollToken + 1 })),
    }),
    {
      name: 'pdfselect-v1',
      // Only persist what should survive reloads. Ephemeral UI state stays in memory.
      // Blob URLs (from uploads) are session-scoped — persisting them leaves a
      // dangling reference on next launch, so fall back to the bundled sample.
      partialize: (s) => ({
        fileUrl: s.fileUrl.startsWith('blob:') ? '/sample.pdf' : s.fileUrl,
        manualSelection: s.manualSelection,
      }),
    },
  ),
);

export const selectActiveSelection = (s: PdfState): Selection | null =>
  s.manualSelection ?? s.aiSelection;
