import { kafka, TOPIC, ensureTopics } from '../config/kafka.js';
import { connectDb } from '../config/db.js';
import { log } from '../utils/logger.js';

export async function runConsumer(groupId, handle) {
  for (;;) {
    try {
      await connectDb();
      await ensureTopics();
      const consumer = kafka.consumer({ groupId });
      await consumer.connect();
      await consumer.subscribe({ topic: TOPIC, fromBeginning: true });
      await consumer.run({
        eachMessage: async ({ partition, message, heartbeat }) => {
          let event;
          try { event = JSON.parse(message.value.toString()); } catch {
            return log.error('invalid message skipped', { service: groupId });
          }
          await handle(event, { partition, heartbeat });
        },
      });
      log.info('consumer started', { service: groupId });
      return;
    } catch (e) {
      log.warn('consumer cannot start, retrying in 5s', { service: groupId, error: e.message });
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}
