import { Server } from 'socket.io';
import { verifyToken } from '../middleware/auth.js';
import { runAsTenant } from '../utils/tenantContext.js';
import { findTicket } from '../services/ticketService.js';
import { Ticket, Comment, User } from '../models/index.js';
import { setIo, staffRoom, userRoom } from './emitter.js';

const online = new Map(); // tenantId -> Map(agentId -> { name, sockets })

const agentList = (tenantId) =>
  [...(online.get(tenantId) || [])].map(([id, a]) => ({ id, name: a.name }));

export function startSockets(httpServer) {
  const io = new Server(httpServer);
  setIo(io);

  // authenticate the handshake
  io.use((socket, next) => {
    try {
      socket.data.user = verifyToken(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    const { id, tenantId, role } = user;
    const isStaff = role !== 'customer';

    socket.join([`tenant:${tenantId}`, userRoom(id)]);
    if (isStaff) socket.join(staffRoom(tenantId));

    const broadcastPresence = () => io.to(`tenant:${tenantId}`).emit('presence:update', agentList(tenantId));

    // helper: runs the handler inside the tenant and answers through the acknowledgement
    const on = (event, handler) => socket.on(event, async (data, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        reply({ ok: true, ...(await runAsTenant(tenantId, () => handler(data || {}))) });
      } catch (e) {
        reply({ ok: false, error: e.status ? e.message : 'Request failed' });
      }
    });

    // fresh snapshot, requested by the client after every (re)connect
    on('sync', async () => ({
      tickets: await Ticket.find(isStaff ? {} : { customerId: id }).sort({ number: -1 }).limit(20).lean(),
      onlineAgents: agentList(tenantId),
    }));

    on('ticket:open', async ({ ticketId }) => {
      const ticket = await findTicket(ticketId, user); // tenant + ownership check
      socket.join(`ticket:${ticket.id}`);
      const comments = await Comment.find({ ticketId: ticket._id }).sort({ createdAt: 1 }).lean();
      return { ticket, comments };
    });

    on('ticket:close', async ({ ticketId }) => { socket.leave(`ticket:${ticketId}`); return {}; });

    on('ticket:typing', async ({ ticketId, typing }) => {
      // only possible if this socket passed the check in ticket:open
      if (socket.rooms.has(`ticket:${ticketId}`)) {
        socket.to(`ticket:${ticketId}`).emit('ticket:typing', { ticketId, userId: id, role, typing: !!typing });
      }
      return {};
    });

    if (role === 'agent') {
      runAsTenant(tenantId, () => User.findById(id)).then((agent) => {
        if (!agent || !socket.connected) return;
        const agents = online.get(tenantId) || new Map();
        const entry = agents.get(id) || { name: agent.name, sockets: new Set() };
        entry.sockets.add(socket.id);
        online.set(tenantId, agents.set(id, entry));
        broadcastPresence();
      }).catch(() => {});

      socket.on('disconnect', () => {
        const entry = online.get(tenantId)?.get(id);
        if (!entry) return;
        entry.sockets.delete(socket.id);
        if (entry.sockets.size === 0) online.get(tenantId).delete(id);
        broadcastPresence();
      });
    }
  });
  return io;
}
