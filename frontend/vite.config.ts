import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiPort = process.env.SADA_API_PORT ?? '8077';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The Guide tab imports ../README.md.
    fs: { allow: ['..'] },
    proxy: {
      '/api': `http://localhost:${apiPort}`,
    },
  },
});
