import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  main: {
    url:
      process.env.DATABASE_MAIN_URL ||
      'postgresql://sogga_user:sogga_password@localhost:5432/sogga_main',
  },
  latest: {
    url:
      process.env.DATABASE_LATEST_URL ||
      'postgresql://sogga_user:sogga_password@localhost:5433/sogga_latest',
  },
  live: {
    url:
      process.env.DATABASE_LIVE_URL ||
      'postgresql://sogga_user:sogga_password@localhost:5434/sogga_live',
  },
  redis: {
    host: (process.env.REDIS_HOST as string) || 'localhost',
    port: parseInt(process.env.REDIS_PORT as string) || 6379,
  },
}));
