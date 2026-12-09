import { createServer } from 'node:http';
import { app } from './app.js';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { connectRedis } from './config/redis.js';
import { connectProducer } from './config/kafka.js';
import { startSockets } from './sockets/index.js';
import { log } from './utils/logger.js';

await connectDb();
connectRedis();
connectProducer(); // not awaited on purpose

const server = createServer(app);
startSockets(server);
server.listen(env.port, () => log.info(`API running on http://localhost:${env.port}`));
