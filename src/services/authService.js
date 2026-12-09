import { randomBytes, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Tenant, User, RefreshToken } from '../models/index.js';
import { runAsTenant } from '../utils/tenantContext.js';
import { AppError, unauthorized } from '../utils/errors.js';

const hash = (token) => createHash('sha256').update(token).digest('hex');
export const hashPassword = (password) => bcrypt.hash(password, 10);
export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, tenantId: u.tenantId });

async function issueTokens(user) {
  const accessToken = jwt.sign({ sub: user.id, tid: String(user.tenantId), role: user.role },
    env.jwtSecret, { expiresIn: env.accessTtl });
  const refreshToken = randomBytes(40).toString('hex');
  await runAsTenant(user.tenantId, () => RefreshToken.create({
    userId: user._id,
    tokenHash: hash(refreshToken), // only the hash is stored
    expiresAt: new Date(Date.now() + env.refreshDays * 86400000),
  }));
  return { accessToken, refreshToken, user: publicUser(user) };
}

export async function registerCompany({ companyName, name, email, password }) {
  if (await User.findOne({ email }).setOptions({ skipTenant: true })) {
    throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered');
  }
  const tenant = await Tenant.create({ name: companyName });
  try {
    const passwordHash = await hashPassword(password);
    const admin = await runAsTenant(tenant.id, () => User.create({ name, email, passwordHash, role: 'admin' }));
    return { tenant, ...(await issueTokens(admin)) };
  } catch (e) {
    await tenant.deleteOne(); // do not leave a tenant without an admin
    throw e;
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash').setOptions({ skipTenant: true });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw unauthorized('Wrong email or password');
  }
  return issueTokens(user);
}

// Rotation: the old token is deleted, so it can be used only once
export async function refresh({ refreshToken }) {
  const old = await RefreshToken.findOneAndDelete({ tokenHash: hash(refreshToken) })
    .setOptions({ skipTenant: true });
  if (!old || old.expiresAt < new Date()) throw unauthorized('Invalid refresh token');
  const user = await runAsTenant(old.tenantId, () => User.findById(old.userId));
  if (!user) throw unauthorized('Invalid refresh token');
  return issueTokens(user);
}

export async function logout({ refreshToken }) {
  await RefreshToken.deleteOne({ tokenHash: hash(refreshToken) }).setOptions({ skipTenant: true });
}
