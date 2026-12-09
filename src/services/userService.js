import { User, RefreshToken } from '../models/index.js';
import { hashPassword, publicUser } from './authService.js';
import { notFound, AppError } from '../utils/errors.js';
import { invalidate } from './cacheService.js';

export async function createUser({ password, ...data }) {
  const user = await User.create({ ...data, passwordHash: await hashPassword(password) });
  return publicUser(user);
}

export async function listUsers({ page, limit, role }) {
  const filter = role ? { role } : {};
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: 1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  return { data: users.map(publicUser), page, limit, total };
}

export async function getUser(id) {
  const user = await User.findById(id);
  if (!user) throw notFound('User');
  return publicUser(user);
}

export async function updateUser(id, { password, ...data }, me) {
  if (id === me.id && data.role && data.role !== 'admin') {
    throw new AppError(409, 'CONFLICT', 'You cannot remove your own admin role');
  }
  if (password) data.passwordHash = await hashPassword(password);
  const user = await User.findByIdAndUpdate(id, data, { returnDocument: 'after' });
  if (!user) throw notFound('User');
  if (password || data.role) await RefreshToken.deleteMany({ userId: id });
  await invalidate(me.tenantId);
  return publicUser(user);
}

export async function deleteUser(id, me) {
  if (id === me.id) throw new AppError(409, 'CONFLICT', 'You cannot delete yourself');
  const user = await User.findByIdAndDelete(id);
  if (!user) throw notFound('User');
  await RefreshToken.deleteMany({ userId: id });
  await invalidate(me.tenantId);
}
