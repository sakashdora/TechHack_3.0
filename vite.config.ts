import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { statementsReleased } from './src/lib/statementRelease';

export default defineConfig(() => {
  return {
    // The browser uses the API for configuration and never needs deployment environment variables.
    envPrefix: [],
    // Demos that show how a solution could work are left out of builds made before the statements are released.
    define: { __STATEMENT_DEMOS__: JSON.stringify(statementsReleased()) },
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
          '**/HackathonDOCS/**',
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
