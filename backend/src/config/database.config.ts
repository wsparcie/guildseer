import { registerAs } from '@nestjs/config';

// Prisma reads DATABASE_URL directly; this config only carries the Redis connection.
export default registerAs('database', () => ({
  redis: {
    host: (process.env.REDIS_HOST as string) || 'localhost',
    port: parseInt(process.env.REDIS_PORT as string) || 6379,
  },
}));
