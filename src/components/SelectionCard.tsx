import { selectActiveSelection, usePdfStore } from '../store/pdfStore';

export function SelectionCard() {
  const active = usePdfStore(selectActiveSelection);
  const aiSelection = usePdfStore((s) => s.aiSelection);
  const manualSelection = usePdfStore((s) => s.manualSelection);
  const selectionMode = usePdfStore((s) => s.selectionMode);
  const toggleSelectionMode = usePdfStore((s) => s.toggleSelectionMode);
  const clearManual = usePdfStore((s) => s.clearManual);
  const requestScrollToActive = usePdfStore((s) => s.requestScrollToActive);

  const isManual = active?.source === 'manual';

  return (
    <aside className="flex h-full w-full flex-col gap-4 overflow-y-auto border-l border-slate-200 bg-white p-5">
      <header>
        <div className="text-xs uppercase tracking-wide text-slate-500">Extracted section</div>
        <h2 className="mt-1 text-lg font-semibold text-slate-900">
          {active?.label ?? 'No selection yet'}
        </h2>
      </header>

      {active ? (
        <div
          className={`rounded-xl border p-4 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
            isManual
              ? 'border-blue-300 bg-blue-50 text-slate-800'
              : 'border-yellow-300 bg-yellow-50 text-slate-800'
          }`}
        >
          <div className="mb-2 flex items-center gap-2">
            <Badge source={active.source} />
            <span className="text-xs text-slate-500">Page {active.pageIndex + 1}</span>
          </div>
          {active.text}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          {aiSelection === null
            ? 'Looking for a suggested section in the document…'
            : 'No section selected.'}
        </div>
      )}

      <div
        className={`rounded-lg p-3 text-xs leading-relaxed ${
          selectionMode
            ? 'bg-blue-50 text-blue-900 ring-1 ring-blue-200'
            : 'bg-slate-50 text-slate-600 ring-1 ring-slate-200'
        }`}
      >
        {selectionMode ? (
          <>
            <strong className="font-semibold">Rectangle mode:</strong> drag a box over
            the PDF to capture everything inside it. Release to save.
          </>
        ) : (
          <>
            <strong className="font-semibold">To override the AI:</strong> just
            highlight the correct text with your mouse. It will replace the yellow
            suggestion with a blue one.
          </>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-2">
        <button
          onClick={requestScrollToActive}
          disabled={!active}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Scroll to section
        </button>

        <button
          onClick={() => toggleSelectionMode()}
          className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium shadow-sm transition ${
            selectionMode
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-white text-slate-900 ring-1 ring-slate-300 hover:bg-slate-50'
          }`}
        >
          {selectionMode ? 'Cancel rectangle mode' : 'Use rectangle tool instead'}
        </button>

        {manualSelection && (
          <button
            onClick={clearManual}
            className="inline-flex items-center justify-center rounded-lg bg-white px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-50"
          >
            Reset to AI suggestion
          </button>
        )}
      </div>
    </aside>
  );
}

function Badge({ source }: { source: 'ai' | 'manual' }) {
  if (source === 'ai') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-yellow-200 px-2 py-0.5 text-xs font-medium text-yellow-900">
        <span className="h-1.5 w-1.5 rounded-full bg-yellow-500" />
        AI suggestion
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-200 px-2 py-0.5 text-xs font-medium text-blue-900">
      <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
      Manual override
    </span>
  );
}
