// Re-sends an old event to show that the notification consumer is idempotent.
// usage: npm run replay            (latest event)   |   npm run replay -- <eventId>
import mongoose from 'mongoose';
import { connectDb } from '../src/config/db.js';
import { producer, TOPIC } from '../src/config/kafka.js';

await connectDb();
const filter = process.argv[2] ? { eventId: process.argv[2] } : {};
// raw collection access: this is a developer tool, not part of the API
const doc = await mongoose.connection.collection('auditLogs').find(filter).sort({ occurredAt: -1 }).limit(1).next();
if (!doc) {
  console.log('No event found');
} else {
  const { eventId, type, tenantId, ticketId, occurredAt, payload } = doc;
  await producer.connect();
  await producer.send({
    topic: TOPIC,
    messages: [{ key: ticketId, value: JSON.stringify({ eventId, type, tenantId, ticketId, occurredAt, payload }) }],
  });
  console.log('Re-sent event', eventId, type);
  await producer.disconnect();
}
await mongoose.disconnect();
