import { runConsumer } from './run.js';
import { env } from '../config/env.js';
import { producer, DLQ } from '../config/kafka.js';
import { ProcessedEvent } from '../models/index.js';
import { runAsTenant } from '../utils/tenantContext.js';
import { log } from '../utils/logger.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const service = 'notification-service';

function sendEmail(event) {
  if (env.failNotify) throw new Error('Forced failure (FAIL_NOTIFY=true)');
  log.info('EMAIL SENT', {
    service, to: event.payload.customerEmail, eventId: event.eventId,
    subject: `Ticket #${event.payload.number}: ${event.type}`,
  });
}

await producer.connect().catch(() => {});
if (env.failNotify) log.warn('FAIL_NOTIFY is ON', { service });

await runConsumer(service, (event, { heartbeat }) => runAsTenant(event.tenantId, async () => {
  // idempotency: skip an eventId that was already handled
  if (await ProcessedEvent.findById(event.eventId)) {
    return log.info('duplicate event ignored', { service, eventId: event.eventId });
  }

  for (let attempt = 0; attempt <= 3; attempt++) { // 1 try + 3 retries
    try {
      sendEmail(event);
      await ProcessedEvent.create({ _id: event.eventId });
      return;
    } catch (e) {
      log.warn('send failed', { service, eventId: event.eventId, attempt: attempt + 1, error: e.message });
      if (attempt < 3) {
        await sleep(1000 * 2 ** attempt); // 1s, 2s, 4s
        await heartbeat();
      } else {
        await producer.connect();
        await producer.send({
          topic: DLQ,
          messages: [{ key: event.ticketId, value: JSON.stringify(event), headers: { error: e.message } }],
        });
        log.error('event moved to DLQ', { service, eventId: event.eventId });
      }
    }
  }
}));
