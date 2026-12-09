import { runConsumer } from './run.js';
import { AuditLog } from '../models/index.js';
import { runAsTenant } from '../utils/tenantContext.js';
import { log } from '../utils/logger.js';

await runConsumer('audit-service', (event) => runAsTenant(event.tenantId, async () => {
  const { eventId, type, ticketId, occurredAt, payload } = event;
  // upsert: the same event is stored only once
  await AuditLog.updateOne({ eventId }, { $setOnInsert: { type, ticketId, occurredAt, payload } }, { upsert: true });
  log.info('event stored', { service: 'audit-service', type, eventId });
}));
