import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { setTenant } from '../utils/tenantContext.js';
import { unauthorized, forbidden } from '../utils/errors.js';

export const verifyToken = (token) => {
  const p = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  return { id: p.sub, tenantId: p.tid, role: p.role };
};

export function authenticate(req, res, next) {
  const [type, token] = (req.headers.authorization || '').split(' ');
  if (type !== 'Bearer' || !token) throw unauthorized();
  try {
    req.user = verifyToken(token);
  } catch {
    throw unauthorized('Invalid or expired token');
  }
  setTenant(req.user.tenantId, next); // tenantId comes ONLY from the verified token
}

export const allow = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden();
  next();
};
