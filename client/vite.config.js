import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const clientDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(clientDir, '..');

export default defineConfig(({ mode }) => {
  // Read PORT from the project-level .env so the dev proxy follows the API.
  const env = loadEnv(mode, rootDir, '');
  const backendPort = Number(env.PORT) || 3001;
  const backend = `http://localhost:${backendPort}`;

  return {
    plugins: [react()],
    envDir: rootDir,
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': {
          target: backend,
          changeOrigin: true,
        },
        '/socket.io': {
          target: backend,
          ws: true,
          changeOrigin: true,
        },
      },
    },
  };
});
