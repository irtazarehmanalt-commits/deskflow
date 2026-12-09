import { Ticket, Comment, Counter, User, STATUSES } from '../models/index.js';
import { AppError, notFound } from '../utils/errors.js';
import { cached, invalidate } from './cacheService.js';
import { publishEvent } from './eventService.js';
import { emitTicketEvent } from '../sockets/emitter.js';

// ownership check: a customer can only reach their own tickets
const scope = (user) => (user.role === 'customer' ? { customerId: user.id } : {});
const cacheOwner = (user) => (user.role === 'customer' ? user.id : 'staff');

export async function findTicket(id, user) {
  const ticket = await Ticket.findOne({ _id: id, ...scope(user) });
  if (!ticket) throw notFound('Ticket');
  return ticket;
}

async function checkAssignee(assignee) {
  if (!assignee) return;
  const staff = await User.findOne({ _id: assignee, role: { $in: ['admin', 'agent'] } });
  if (!staff) throw new AppError(400, 'VALIDATION_ERROR', 'Assignee must be an agent or admin of your company');
}

export async function createTicket(data, user) {
  let customerId = user.id;
  if (user.role !== 'customer' && data.customerId) {
    const customer = await User.findOne({ _id: data.customerId, role: 'customer' });
    if (!customer) throw new AppError(400, 'VALIDATION_ERROR', 'customerId is not a customer');
    customerId = customer.id;
  }
  const assignee = user.role === 'customer' ? null : data.assignee;
  await checkAssignee(assignee);

  const counter = await Counter.findOneAndUpdate({}, { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' });
  const ticket = await Ticket.create({
    title: data.title, description: data.description, priority: data.priority,
    assignee, customerId, number: counter.seq,
  });

  await invalidate(user.tenantId);
  emitTicketEvent('ticket:created', ticket, ticket.toJSON());
  publishEvent('ticket.created', ticket, { priority: ticket.priority });
  return ticket;
}

export function listTickets(query, user) {
  const { page, limit, ...filters } = query;
  const name = `tickets:${cacheOwner(user)}:${new URLSearchParams(
    Object.entries(query).sort()).toString()}`;
  return cached(user.tenantId, name, async () => {
    const filter = { ...filters, ...scope(user) };
    const [data, total] = await Promise.all([
      Ticket.find(filter).sort({ number: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Ticket.countDocuments(filter),
    ]);
    return { data, page, limit, total };
  });
}

export function getStats(user) {
  return cached(user.tenantId, `stats:${cacheOwner(user)}`, async () => {
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    const match = user.role === 'customer' ? [{ $match: { customerId: await ownId(user) } }] : [];
    const rows = await Ticket.aggregate([...match, { $group: { _id: '$status', count: { $sum: 1 } } }]);
    rows.forEach((r) => { counts[r._id] = r.count; });
    return counts;
  });
}
// aggregate() does not convert strings to ObjectId, so take the real id from the database
const ownId = async (user) => (await User.findById(user.id))?._id;

export async function updateTicket(id, changes, user) {
  await findTicket(id, user);
  await checkAssignee(changes.assignee);
  const ticket = await Ticket.findByIdAndUpdate(id, changes, { returnDocument: 'after' });
  if (!ticket) throw notFound('Ticket');
  await invalidate(user.tenantId);
  emitTicketEvent('ticket:updated', ticket, ticket.toJSON());
  return ticket;
}

export async function changeStatus(id, status, user) {
  const current = await findTicket(id, user);
  const from = current.status;
  const invalid = new AppError(409, 'INVALID_TRANSITION', `Cannot change status from ${from} to ${status}`);
  if (STATUSES.indexOf(status) !== STATUSES.indexOf(from) + 1) throw invalid; // only one step forward

  // the old status is part of the filter, so two agents cannot both change it
  const ticket = await Ticket.findOneAndUpdate({ _id: id, status: from }, { status },
    { returnDocument: 'after' });
  if (!ticket) throw invalid;

  await invalidate(user.tenantId);
  emitTicketEvent('ticket:updated', ticket, ticket.toJSON());
  publishEvent('ticket.status_changed', ticket, { from, to: status });
  return ticket;
}

export async function deleteTicket(id, user) {
  const ticket = await Ticket.findByIdAndDelete(id);
  if (!ticket) throw notFound('Ticket');
  await Comment.deleteMany({ ticketId: ticket._id });
  await invalidate(user.tenantId);
}

export async function listComments(ticketId, { page, limit }, user) {
  const ticket = await findTicket(ticketId, user);
  const filter = { ticketId: ticket._id };
  const [data, total] = await Promise.all([
    Comment.find(filter).sort({ createdAt: 1 }).skip((page - 1) * limit).limit(limit),
    Comment.countDocuments(filter),
  ]);
  return { data, page, limit, total };
}

export async function addComment(ticketId, body, user) {
  const ticket = await findTicket(ticketId, user);
  const comment = await Comment.create({ ticketId: ticket._id, authorId: user.id, body });
  await invalidate(user.tenantId);
  emitTicketEvent('comment:added', ticket, comment.toJSON());
  publishEvent('comment.added', ticket, { commentId: comment.id, body });
  return comment;
}

export async function deleteComment(id, user) {
  const comment = await Comment.findByIdAndDelete(id);
  if (!comment) throw notFound('Comment');
  await invalidate(user.tenantId);
}
