import { AppError } from '../utils/errors.js';

// validate(schema) checks req.body; validate(schema, 'query') checks the query string
export const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid input', details);
  }
  req.valid = result.data; // unknown fields (like tenantId) are removed
  next();
};
