import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';
import { ensureDatabaseReady, getPool, isPostgresConfigured } from './pg.js';

const buckets = new Map<string, { hits: number; expiresAt: number }>();
const MAX_LOCAL_BUCKETS = 5_000;
let nextLocalCleanup = 0;

function clientAddress(req: Request) {
  if (process.env.VERCEL) {
    const ip = req.get('x-vercel-forwarded-for')?.trim();
    return ip && isIP(ip) ? ip : req.socket.remoteAddress || 'unknown';
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function takeLocal(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (now >= nextLocalCleanup) {
    for (const [id, bucket] of buckets) if (bucket.expiresAt <= now) buckets.delete(id);
    nextLocalCleanup = now + 10_000;
  }
  const bucket = buckets.get(key);
  if (bucket && bucket.expiresAt > now) {
    if (bucket.hits >= limit) return false;
    bucket.hits++;
  } else {
    if (!bucket && buckets.size >= MAX_LOCAL_BUCKETS) return false;
    buckets.set(key, { hits: 1, expiresAt: now + windowMs });
  }
  return true;
}

async function takePostgres(key: string, limit: number, windowMs: number) {
  await ensureDatabaseReady();
  const { rowCount } = await getPool().query(
    `insert into api_rate_limits (bucket, hits, expires_at)
     values ($1, 1, now() + $3::integer * interval '1 millisecond')
     on conflict (bucket) do update
       set hits = case when api_rate_limits.expires_at <= now() then 1 else api_rate_limits.hits + 1 end,
           expires_at = case when api_rate_limits.expires_at <= now() then excluded.expires_at else api_rate_limits.expires_at end
     where api_rate_limits.expires_at <= now() or api_rate_limits.hits < $2
     returning hits`,
    [key, limit, windowMs]
  );
  return Boolean(rowCount);
}

export function rateLimit(limit: number, windowMs: number, shared = false) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const key = createHash('sha256').update(JSON.stringify([req.method, req.route.path, clientAddress(req)])).digest('hex');
    try {
      const allowed = shared && isPostgresConfigured()
        ? await takePostgres(key, limit, windowMs)
        : takeLocal(key, limit, windowMs);
      if (allowed) return next();
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    } catch {
      return res.status(503).json({ error: 'This service is temporarily unavailable. Please try again shortly.' });
    }
  };
}

export async function removeExpiredRateLimits() {
  if (!isPostgresConfigured()) return;
  await ensureDatabaseReady();
  await getPool().query("delete from api_rate_limits where expires_at < now() - interval '1 hour'");
}
