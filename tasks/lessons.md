# Lessons

## 1. Pin `pdfjs-dist` to the exact version `react-pdf` depends on

**Mistake:** Installed `pdfjs-dist` independently and took the latest (`5.6.205`), while `react-pdf@10.4.1` bundles `5.4.296`. The worker loaded from our direct install was rejected at runtime: `The API version "5.4.296" does not match the Worker version "5.6.205"`. PDFs silently fail to load.

**Rule:** When using `react-pdf`, `npm install pdfjs-dist@<exact version react-pdf depends on>` — check `node_modules/react-pdf/package.json`. Do not rely on caret ranges.

**Applies when:** Any project using `react-pdf` + a direct `pdfjs-dist` import (including the `?url` worker import pattern).

## 2. Don't persist session-only URLs

**Mistake:** Persisted `fileUrl` in Zustand's `localStorage` without filtering, so an uploaded file's `blob:` URL got saved and dereferenced on next launch → silent PDF load failure.

**Rule:** In `partialize`, substitute session-only URLs (`blob:`, `object:`) with a safe default before serialization.

**Applies when:** Persisting any state that may contain resource URLs, object URLs, or other non-serializable-across-sessions references.

## 3. Verify dev runtime, not just type-check

**Mistake:** Declared "verified" after `tsc --noEmit` + production build passed. Neither catches runtime version mismatches between libraries.

**Rule:** After a clean build, also read the dev server's browser-console-forwarded log (Vite surfaces these in terminal as `[vite] (client) [console.error]`) before marking done.

**Applies when:** Any task that ends with "start the dev server". Look for `console.error` / `console.warn` lines in the terminal file before declaring success.
