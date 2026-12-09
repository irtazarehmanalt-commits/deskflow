import mongoose from 'mongoose';
import { safeRedis } from '../config/redis.js';
import { pingKafka } from '../config/kafka.js';
import { withTimeout } from '../utils/errors.js';

export const live = (req, res) => res.json({ status: 'ok' });

export const ready = async (req, res) => {
  const [mongo, redis, kafka] = await Promise.all([
    withTimeout(mongoose.connection.db.admin().ping(), 1500).then(() => true, () => false),
    safeRedis((r) => r.ping()).then((v) => v === 'PONG'),
    pingKafka(),
  ]);
  const status = !mongo ? 'down' : redis && kafka ? 'ok' : 'degraded';
  const text = (up) => (up ? 'up' : 'down');
  res.status(mongo ? 200 : 503).json({ status, checks: { mongo: text(mongo), redis: text(redis), kafka: text(kafka) } });
};
