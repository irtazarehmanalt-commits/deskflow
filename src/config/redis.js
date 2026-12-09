import { createClient } from 'redis';
import { env } from './env.js';
import { log } from '../utils/logger.js';
import { withTimeout } from '../utils/errors.js';

export const redis = createClient({
  url: env.redisUrl,
  disableOfflineQueue: true, // fail immediately when Redis is down (no hanging)
  socket: { connectTimeout: 1000, reconnectStrategy: (n) => Math.min(n * 200, 2000) },
});

let lastError = 0;
redis.on('error', (e) => {
  if (Date.now() - lastError > 10000) { log.warn('redis unavailable', { error: e.message }); lastError = Date.now(); }
});
redis.on('ready', () => log.info('redis connected'));

export const connectRedis = () => { redis.connect().catch(() => {}); };

// Runs a Redis command; returns `fallback` if Redis is down or slow.
export async function safeRedis(command, fallback = null) {
  if (!redis.isReady) return fallback;
  try { return await withTimeout(command(redis), 500); } catch { return fallback; }
}
