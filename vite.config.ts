import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  worker: { format: 'es' },
  // pdfjs's worker is loaded via `?url` — never let the dep optimizer touch it.
  optimizeDeps: { exclude: ['pdfjs-dist/build/pdf.worker.min.mjs'] },
});
