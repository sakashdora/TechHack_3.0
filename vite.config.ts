import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    // The browser uses the API for configuration and never needs deployment environment variables.
    envPrefix: [],
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['jsqr'],
    },
    server: {
      host: '127.0.0.1',
      fs: {
        deny: [
          '**/.env*',
          '**/.data/**',
          '**/.git/**',
          '**/server/**',
          '**/server.ts',
          '**/api/**',
          '**/supabase/**',
          '**/build/**',
          '**/*.{pem,key}',
        ],
      },
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
