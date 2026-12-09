import { safeRedis } from '../config/redis.js';

const TTL = 60;

// Each tenant has a version number. A write increases it, so all old keys are
// ignored at once (they expire by themselves after 60s).
export async function cached(tenantId, name, load) {
  const version = await safeRedis(async (r) => (await r.get(`ver:${tenantId}`)) || '0');
  if (version === null) return { value: await load(), hit: false }; // Redis down: bypass

  const key = `cache:${tenantId}:v${version}:${name}`;
  const found = await safeRedis((r) => r.get(key));
  if (found) return { value: JSON.parse(found), hit: true };

  const value = await load();
  await safeRedis((r) => r.set(key, JSON.stringify(value), { EX: TTL }));
  return { value, hit: false };
}

export const invalidate = (tenantId) => safeRedis((r) => r.incr(`ver:${tenantId}`));
