import express from 'express';
import router from './routes/index.js';
import { live, ready } from './controllers/healthController.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler, unknownRoute } from './middleware/errorHandler.js';

export const app = express();
app.use(requestLogger);
app.use(express.json({ limit: '100kb' }));
app.use(express.static('public'));
app.get('/health/live', live);
app.get('/health/ready', ready);
app.use('/api/v1', router);
app.use(unknownRoute);
app.use(errorHandler);
