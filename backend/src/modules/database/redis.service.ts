import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly redis: Redis;
  private subscriber?: Redis;
  /** One handler per channel; a single duplicated connection receives every channel. */
  private readonly handlers = new Map<string, (message: string) => void>();

  constructor(private configService: ConfigService) {
    this.redis = new Redis({
      host: this.configService.get('database.redis.host'),
      port: this.configService.get('database.redis.port'),
      password: this.configService.get('database.redis.password') || undefined,
    });
  }

  async get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.redis.setex(key, ttlSeconds, value);
    } else {
      await this.redis.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async keys(pattern: string): Promise<string[]> {
    return this.redis.keys(pattern);
  }

  async incr(key: string, windowSeconds: number): Promise<number> {
    const count = await this.redis.incr(key);
    if (count === 1) await this.redis.expire(key, windowSeconds);
    return count;
  }

  async incrNoExpiry(key: string): Promise<number> {
    return this.redis.incr(key);
  }

  async ping(): Promise<number> {
    const start = Date.now();
    await this.redis.ping();
    return Date.now() - start;
  }

  /** Publishes a cross-instance invalidation message (privacy opt-outs, caches). */
  async publish(channel: string, message: string): Promise<void> {
    await this.redis.publish(channel, message);
  }

  /** Subscribes to an invalidation channel; every replica receives every message. */
  async subscribe(
    channel: string,
    handler: (message: string) => void,
  ): Promise<void> {
    this.handlers.set(channel, handler);
    if (!this.subscriber) {
      this.subscriber = this.redis.duplicate();
      this.subscriber.on('message', (ch: string, message: string) => {
        this.handlers.get(ch)?.(message);
      });
    }
    await this.subscriber.subscribe(channel);
  }

  onModuleDestroy() {
    this.subscriber?.disconnect();
    this.redis.disconnect();
  }
}
