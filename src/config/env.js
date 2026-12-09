try { process.loadEnvFile(); } catch { /* no .env file: use defaults */ }

export const env = {
  port: Number(process.env.PORT || 3000),
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/deskflow',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  kafkaBroker: process.env.KAFKA_BROKER || 'localhost:9092',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  accessTtl: process.env.ACCESS_TTL || '15m',
  refreshDays: Number(process.env.REFRESH_DAYS || 7),
  failNotify: process.env.FAIL_NOTIFY === 'true',
};
