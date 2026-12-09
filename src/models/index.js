import mongoose from 'mongoose';
import { tenantPlugin } from './tenantPlugin.js';

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name });
const options = { timestamps: true, versionKey: false };

export const ROLES = ['admin', 'agent', 'customer'];
export const PRIORITIES = ['low', 'medium', 'high'];
export const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

// The tenant itself is the only model without the plugin
export const Tenant = model('Tenant', new Schema({
  name: { type: String, required: true, unique: true },
}, options));

const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, required: true },
}, options);
userSchema.plugin(tenantPlugin);
userSchema.index({ tenantId: 1, role: 1 });
export const User = model('User', userSchema);

const ticketSchema = new Schema({
  number: { type: Number, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  priority: { type: String, enum: PRIORITIES, default: 'medium' },
  status: { type: String, enum: STATUSES, default: 'open' },
  assignee: { ...ref('User'), default: null },
  customerId: { ...ref('User'), required: true },
}, options);
ticketSchema.plugin(tenantPlugin);
ticketSchema.index({ tenantId: 1, number: 1 }, { unique: true }); // unique number per tenant
ticketSchema.index({ tenantId: 1, status: 1, priority: 1 });
ticketSchema.index({ tenantId: 1, customerId: 1 });
export const Ticket = model('Ticket', ticketSchema);

const commentSchema = new Schema({
  ticketId: { ...ref('Ticket'), required: true },
  authorId: { ...ref('User'), required: true },
  body: { type: String, required: true },
}, options);
commentSchema.plugin(tenantPlugin);
commentSchema.index({ tenantId: 1, ticketId: 1, createdAt: 1 });
export const Comment = model('Comment', commentSchema);

const counterSchema = new Schema({ seq: { type: Number, default: 0 } }, { versionKey: false });
counterSchema.plugin(tenantPlugin);
counterSchema.index({ tenantId: 1 }, { unique: true });
export const Counter = model('Counter', counterSchema);

const refreshSchema = new Schema({
  userId: { ...ref('User'), required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 }, // MongoDB deletes expired tokens
}, options);
refreshSchema.plugin(tenantPlugin);
export const RefreshToken = model('RefreshToken', refreshSchema);

const auditSchema = new Schema({
  eventId: { type: String, required: true, unique: true },
  type: String,
  ticketId: String,
  occurredAt: Date,
  payload: Object,
}, options);
auditSchema.plugin(tenantPlugin);
auditSchema.index({ tenantId: 1, occurredAt: -1 });
export const AuditLog = model('AuditLog', auditSchema, 'auditLogs');

const processedSchema = new Schema({ _id: String }, options); // _id = eventId
processedSchema.plugin(tenantPlugin);
export const ProcessedEvent = model('ProcessedEvent', processedSchema);
