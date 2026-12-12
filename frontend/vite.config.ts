import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  // '^/api/', not '/api': a plain prefix also sends the /api-keys page to the backend on reload
  server: { proxy: { '^/api/': 'http://localhost:4000' }, fs: { allow: ['..'] } }, // lets the Docs page import ../docs/*.md
});
