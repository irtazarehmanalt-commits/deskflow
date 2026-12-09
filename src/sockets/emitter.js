let io = null;
export const setIo = (server) => { io = server; };

export const staffRoom = (tenantId) => `tenant:${tenantId}:staff`;
export const userRoom = (userId) => `user:${userId}`;

// goes to the tenant's staff + the customer who owns the ticket, nobody else
export function emitTicketEvent(name, ticket, data) {
  io?.to([staffRoom(ticket.tenantId), userRoom(ticket.customerId)]).emit(name, data);
}
