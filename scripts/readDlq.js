// Prints the messages in the dead-letter topic. Stop with Ctrl+C.
import { kafka, DLQ } from '../src/config/kafka.js';

const consumer = kafka.consumer({ groupId: `dlq-viewer-${Date.now()}` });
await consumer.connect();
await consumer.subscribe({ topic: DLQ, fromBeginning: true });
console.log(`Reading ${DLQ} ...`);
await consumer.run({
  eachMessage: async ({ partition, message }) => console.log({
    partition,
    key: message.key.toString(),
    error: message.headers.error?.toString(),
    event: JSON.parse(message.value.toString()),
  }),
});
