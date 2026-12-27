import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: [],
    proxy: {
      '/api/events': {
        target: process.env.PROCTOR_API_ORIGIN || 'http://127.0.0.1:5001',
        ws: true,
        changeOrigin: true,
      },
      '/api': {
        target: process.env.PROCTOR_API_ORIGIN || 'http://127.0.0.1:5001',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (_err, _req, res) => {
            if (res && !res.headersSent) {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success: false, restarting: true }));
            }
          });
        }
      }
    }
  }
});
