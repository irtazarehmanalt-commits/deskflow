import { Kafka, logLevel, Partitioners } from 'kafkajs';
import { env } from './env.js';
import { log } from '../utils/logger.js';
import { withTimeout } from '../utils/errors.js';

export const TOPIC = 'ticket.events';
export const DLQ = 'ticket.events.dlq';

export const kafka = new Kafka({
  clientId: 'deskflow',
  brokers: [env.kafkaBroker],
  logLevel: logLevel.NOTHING,
  connectionTimeout: 2000,
  retry: { initialRetryTime: 300, retries: 5 },
});

export const producer = kafka.producer({ createPartitioner: Partitioners.DefaultPartitioner });
let ready = false;

export async function ensureTopics() {
  const admin = kafka.admin();
  await admin.connect();
  const existing = await admin.listTopics();
  const topics = [TOPIC, DLQ]
    .filter((t) => !existing.includes(t))
    .map((topic) => ({ topic, numPartitions: 3, replicationFactor: 1 }));
  if (topics.length) await admin.createTopics({ topics, waitForLeaders: true });
  await admin.disconnect();
}

// Keeps trying in the background, so the API can start even if Kafka is down.
export async function connectProducer() {
  try {
    await ensureTopics();
    await producer.connect();
    ready = true;
    log.info('kafka producer connected');
  } catch (e) {
    log.warn('kafka unavailable, retrying in 5s', { error: e.message });
    setTimeout(connectProducer, 5000);
  }
}

export const isProducerReady = () => ready;

export async function pingKafka() {
  const admin = kafka.admin({ retry: { retries: 0 } });
  try {
    await withTimeout(admin.connect().then(() => admin.describeCluster()), 2500);
    return true;
  } catch {
    return false;
  } finally {
    admin.disconnect().catch(() => {});
  }
}
