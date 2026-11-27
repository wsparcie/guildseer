import {
  Controller,
  Get,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Client } from 'discord.js';
import { PrismaService } from './modules/database/prisma.service';
import { RedisService } from './modules/database/redis.service';

/**
 * Health endpoints. `/health` is a liveness check for the container (always 200);
 * `/health/ready` is for an outside probe and fails when the database or Redis is down.
 * Both report dependency latency and whether the Discord gateway is connected.
 */
@ApiExcludeController()
@Controller('health')
export class HealthController {
  private readonly startedAt = Date.now();

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    @Optional() private client?: Client,
  ) {}

  @Get()
  async health() {
    const { db, redis } = await this.timings();
    return {
      status: 'ok',
      uptime: Math.round((Date.now() - this.startedAt) / 1000),
      db,
      redis,
      discord: this.discord(),
    };
  }

  @Get('ready')
  async ready() {
    const { db, redis } = await this.timings();
    if (db === null || redis === null) {
      throw new ServiceUnavailableException({
        status: 'unavailable',
        db,
        redis,
        discord: this.discord(),
      });
    }
    return { status: 'ready', db, redis, discord: this.discord() };
  }

  private discord(): 'ready' | 'disconnected' | 'unknown' {
    if (!this.client) return 'unknown';
    return this.client.isReady() ? 'ready' : 'disconnected';
  }

  private async timings(): Promise<{
    db: number | null;
    redis: number | null;
  }> {
    const [db, redis] = await Promise.all([
      this.ms(() => this.prisma.$queryRaw`SELECT 1`),
      this.ms(() => this.redis.ping()),
    ]);
    return { db, redis };
  }

  /** Round-trip in milliseconds, or null when the dependency is down. */
  private async ms(fn: () => Promise<unknown>): Promise<number | null> {
    const start = Date.now();
    try {
      await fn();
      return Date.now() - start;
    } catch {
      return null;
    }
  }
}
