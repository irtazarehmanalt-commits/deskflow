import { randomUUID } from 'node:crypto';
import { producer, TOPIC, isProducerReady } from '../config/kafka.js';
import { User } from '../models/index.js';
import { log } from '../utils/logger.js';

// Not awaited by the request: if Kafka is down the API still succeeds.
export async function publishEvent(type, ticket, payload = {}) {
  try {
    const customer = await User.findById(ticket.customerId);
    const event = {
      eventId: randomUUID(),
      type,
      tenantId: String(ticket.tenantId),
      ticketId: String(ticket._id),
      occurredAt: new Date().toISOString(),
      payload: { number: ticket.number, title: ticket.title, customerEmail: customer?.email, ...payload },
    };
    if (!isProducerReady()) throw new Error('producer not connected');
    await producer.send({ topic: TOPIC, messages: [{ key: event.ticketId, value: JSON.stringify(event) }] });
    log.info('event published', { type, eventId: event.eventId });
  } catch (e) {
    log.warn('event not published', { type, error: e.message });
  }
}
