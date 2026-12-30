import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createApiApp } from './server/app.js';
import { notifyStatementRelease } from './server/operations.js';
import { removeExpiredRateLimits } from './server/rateLimit.js';

async function startServer() {
  const app = createApiApp();
  const server = http.createServer(app);

  // Frontend Vite middleware (dev) or static dist serving (production)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use('/server.js', (_req, res) => { res.sendStatus(404); });
    // Built files have a content hash in their name, so browsers can keep them.
    app.use('/assets', express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
  server.listen(PORT, host, () => {
    console.log(`Srusti TechHack 3.0 listening on http://${host}:${PORT}`);
    if (process.env.NODE_ENV === 'production') {
      const checkRelease = () => void notifyStatementRelease().catch(() => console.error('[statement-release] Scheduled delivery failed.'));
      checkRelease();
      const timer = setInterval(checkRelease, 60_000);
      const cleanup = setInterval(() => {
        void removeExpiredRateLimits().catch(() => console.error('[rate-limit] Cleanup failed.'));
      }, 60 * 60_000);
      timer.unref();
      cleanup.unref();
      server.once('close', () => {
        clearInterval(timer);
        clearInterval(cleanup);
      });
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
