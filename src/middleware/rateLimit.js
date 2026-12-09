import { safeRedis } from '../config/redis.js';
import { AppError } from '../utils/errors.js';

// 5 login attempts per minute for each IP + email
export async function loginLimiter(req, res, next) {
  const key = `login:${req.ip}:${req.valid.email}`;
  const result = await safeRedis((r) => r.multi()
    .set(key, 0, { EX: 60, NX: true }) // start a 60s window
    .incr(key)
    .ttl(key)
    .exec());

  if (result) {
    const [, count, ttl] = result;
    if (count > 5) {
      res.set('Retry-After', String(Math.max(ttl, 1)));
      throw new AppError(429, 'TOO_MANY_REQUESTS', 'Too many login attempts, try again later');
    }
  }
  next(); // if Redis is down we let the request through
}
