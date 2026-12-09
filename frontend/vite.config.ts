import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The backend is reached through a relative /api path. In development the
// Vite server forwards it to the FastAPI backend; in containers nginx does.
const apiTarget = process.env.INFRAMIND_API_URL ?? 'http://localhost:8000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  build: {
    // The dashboard chunk carries MUI X Charts and Data Grid; it loads only on that page.
    chunkSizeWarningLimit: 900,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
