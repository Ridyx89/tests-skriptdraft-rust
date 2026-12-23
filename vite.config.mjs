import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 4000, assetsInlineLimit: 0, rollupOptions: { input: ['index.html', 'classic.html'] } },
  server: { port: 5173, strictPort: true },
});
