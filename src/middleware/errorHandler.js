import { log } from '../utils/logger.js';
import { AppError, notFound } from '../utils/errors.js';

export const unknownRoute = () => { throw notFound('Route'); };

export function errorHandler(err, req, res, next) {
  let e = err;
  if (err.type === 'entity.parse.failed') e = new AppError(400, 'INVALID_JSON', 'Body is not valid JSON');
  else if (err.name === 'CastError') e = notFound();
  else if (err.code === 11000) e = new AppError(409, 'DUPLICATE', 'This value already exists');

  const status = e.status || 500;
  if (status >= 500) log.error(err.message, { correlationId: req.correlationId, stack: err.stack });

  // the one error format used by the whole API
  res.status(status).json({
    error: {
      code: status >= 500 ? 'INTERNAL_ERROR' : e.code || 'BAD_REQUEST',
      message: status >= 500 ? 'Something went wrong' : e.message,
      details: e.details,
      correlationId: req.correlationId,
    },
  });
}
