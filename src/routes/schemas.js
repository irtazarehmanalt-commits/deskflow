import { z } from 'zod';
import { ROLES, PRIORITIES, STATUSES } from '../models/index.js';

const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const email = z.email().transform((e) => e.toLowerCase());
const password = z.string().min(8).max(72);
const name = z.string().trim().min(2).max(60);
const page = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

export const register = z.object({ companyName: name, name, email, password });
export const login = z.object({ email, password: z.string().min(1) });
export const refresh = z.object({ refreshToken: z.string().min(1) });
export const tenant = z.object({ name });
export const createUser = z.object({ name, email, password, role: z.enum(ROLES) });
export const updateUser = z.object({ name, password, role: z.enum(ROLES) }).partial();
export const userQuery = z.object({ ...page, role: z.enum(ROLES).optional() });
export const createTicket = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(3).max(2000),
  priority: z.enum(PRIORITIES).default('medium'),
  assignee: id.nullable().optional(),
  customerId: id.optional(),
});
export const updateTicket = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(3).max(2000),
  priority: z.enum(PRIORITIES),
  assignee: id.nullable(),
}).partial();
export const status = z.object({ status: z.enum(STATUSES) });
export const ticketQuery = z.object({
  ...page,
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  assignee: id.optional(),
});
export const comment = z.object({ body: z.string().trim().min(1).max(1000) });
export const pageQuery = z.object(page);
