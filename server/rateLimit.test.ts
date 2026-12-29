import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { rateLimit } from './rateLimit.js';

test('a rate limit follows the route across resource IDs and reports when to retry', async () => {
  const app = express();
  app.post('/resources/:id', rateLimit(2, 60_000), (_req, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}/resources`;
    assert.equal((await fetch(`${base}/a`, { method: 'POST' })).status, 204);
    assert.equal((await fetch(`${base}/b`, { method: 'POST' })).status, 204);
    const limited = await fetch(`${base}/c`, { method: 'POST' });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '60');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
