import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'web',
  publicDir: '../public',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8686' },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
});
