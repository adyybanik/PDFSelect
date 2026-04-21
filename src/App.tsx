import { useRef } from 'react';
import { PdfViewer } from './components/PdfViewer';
import { SelectionCard } from './components/SelectionCard';
import { usePdfStore } from './store/pdfStore';

// The phrase the fake "AI" will look for and highlight. In a real build this
// would come back from your extraction API as a (page, rect, text) payload —
// the rest of the app already speaks that shape (see src/types.ts).
const AI_MARKER =
  'Material adverse events detected during Q2 include a sustained 14% decline in segment revenue';

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const setFileUrl = usePdfStore((s) => s.setFileUrl);
  const fileUrl = usePdfStore((s) => s.fileUrl);

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFileUrl(url);
  };

  const resetSample = () => setFileUrl('/sample.pdf');

  return (
    <div className="flex h-full w-full flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-base font-semibold tracking-tight text-slate-900">PDFSelect</h1>
          <span className="text-xs text-slate-500">
            AI extraction preview — drag to override
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={resetSample}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
            disabled={fileUrl === '/sample.pdf'}
          >
            Reset to sample
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Open PDF
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={onUpload}
          />
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-12">
        <section className="col-span-12 min-h-0 lg:col-span-8">
          <PdfViewer aiMarkerPhrase={AI_MARKER} />
        </section>
        <section className="col-span-12 min-h-0 lg:col-span-4">
          <SelectionCard />
        </section>
      </main>
    </div>
  );
}
