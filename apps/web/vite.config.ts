import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // Dev-only: forwards API calls to the Fastify server so the dashboard
      // needs no hardcoded backend URL.
      '/health': 'http://localhost:3001',
      '/api': 'http://localhost:3001',
    },
  },
});
