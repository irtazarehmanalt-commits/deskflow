import { randomUUID } from 'node:crypto';
import { log } from '../utils/logger.js';

export function requestLogger(req, res, next) {
  const start = Date.now();
  req.correlationId = req.get('x-correlation-id') || randomUUID();
  res.set('X-Correlation-Id', req.correlationId);
  res.on('finish', () => log.info('request', {
    correlationId: req.correlationId,
    method: req.method,
    path: req.originalUrl,
    status: res.statusCode,
    ms: Date.now() - start,
    tenantId: req.user?.tenantId,
    userId: req.user?.id,
  }));
  next();
}
