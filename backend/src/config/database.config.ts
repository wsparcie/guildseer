import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  redis: {
    host: (process.env.REDIS_HOST as string) || 'localhost',
    port: parseInt(process.env.REDIS_PORT as string) || 6379,
    password: (process.env.REDIS_PASSWORD as string) || '',
  },
}));
