import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { RedisService } from './redis.service';

function key(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}

/** Replicas keep their opt-out set in sync through this channel. */
const OPTOUT_CHANNEL = 'sogga:privacy:optout';

interface OptOutMessage {
  op: 'add' | 'remove-guild';
  guildId: string;
  userId?: string;
}

/**
 * Privacy controls: which members opted out of tracking (per server) and the deletion
 * of a member's or a whole guild's data. The opt-out set is held in memory for O(1)
 * checks on every gateway event and loaded from the database on startup. Changes are
 * published over Redis so every replica applies them without a restart.
 */
@Injectable()
export class PrivacyService implements OnModuleInit {
  private readonly logger = new Logger(PrivacyService.name);
  private readonly optedOut = new Set<string>();

  constructor(
    private db: DatabaseService,
    private redis: RedisService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Fail closed: if the opt-out list cannot be read we must not silently start
    // tracking members who asked us not to. Retry a few times, then refuse to start.
    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const rows = await this.db.prisma.privacyOptOut.findMany();
        for (const row of rows) this.optedOut.add(key(row.guildId, row.userId));
        this.logger.log(`Loaded ${this.optedOut.size} privacy opt-outs`);
        await this.subscribe();
        return;
      } catch (error) {
        this.logger.error(
          `Could not load privacy opt-outs (attempt ${attempt}/${maxAttempts}): ${(error as Error).message}`,
        );
        if (attempt === maxAttempts) {
          // Refuse to run with an empty opt-out set: that would re-enable tracking
          // for everyone who opted out. Better a loud failed start than silent abuse.
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }
  }

  private async subscribe(): Promise<void> {
    try {
      await this.redis.subscribe(OPTOUT_CHANNEL, (message) =>
        this.applyInvalidation(message),
      );
    } catch (error) {
      // A missing pub/sub link degrades cross-replica sync but never silently
      // forgets the opt-outs this replica already loaded.
      this.logger.warn(
        `Opt-out cross-replica sync is unavailable: ${(error as Error).message}`,
      );
    }
  }

  private applyInvalidation(message: string): void {
    try {
      const data = JSON.parse(message) as OptOutMessage;
      if (data.op === 'add' && data.userId) {
        this.optedOut.add(key(data.guildId, data.userId));
      } else if (data.op === 'remove-guild') {
        for (const entry of this.optedOut) {
          if (entry.startsWith(`${data.guildId}:`)) this.optedOut.delete(entry);
        }
      }
    } catch {
      // Ignore malformed messages from other producers.
    }
  }

  private async broadcast(message: OptOutMessage): Promise<void> {
    try {
      await this.redis.publish(OPTOUT_CHANNEL, JSON.stringify(message));
    } catch (error) {
      this.logger.warn(
        `Could not broadcast opt-out change: ${(error as Error).message}`,
      );
    }
  }

  isOptedOut(guildId: string, userId: string): boolean {
    return this.optedOut.has(key(guildId, userId));
  }

  async forgetMe(guildId: string, userId: string) {
    const counts = await this.db.forgetUser(guildId, userId);
    await this.db.prisma.privacyOptOut.upsert({
      where: { userId_guildId: { userId, guildId } },
      update: {},
      create: { userId, guildId },
    });
    this.optedOut.add(key(guildId, userId));
    await this.broadcast({ op: 'add', guildId, userId });
    this.logger.log(
      `Data deletion (/forget-me) for user ${userId} in guild ${guildId}: ${counts.messages} messages, ${counts.voiceStates} voice states`,
    );
    return counts;
  }

  async deleteGuild(guildId: string): Promise<void> {
    await this.db.deleteGuildData(guildId);
    await this.db.prisma.privacyOptOut.deleteMany({ where: { guildId } });
    for (const entry of this.optedOut) {
      if (entry.startsWith(`${guildId}:`)) this.optedOut.delete(entry);
    }
    await this.broadcast({ op: 'remove-guild', guildId });
  }
}
