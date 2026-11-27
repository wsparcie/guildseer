import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from './database.service';

/** "guildId:userId" */
function key(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}

/**
 * Privacy controls: which members opted out of tracking (per server) and the deletion
 * of a member's or a whole guild's data. The opt-out set is held in memory for O(1)
 * checks on every gateway event and loaded from the database on startup.
 */
@Injectable()
export class PrivacyService implements OnModuleInit {
  private readonly logger = new Logger(PrivacyService.name);
  private readonly optedOut = new Set<string>();

  constructor(private db: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    try {
      const rows = await this.db.prisma.privacyOptOut.findMany();
      for (const row of rows) this.optedOut.add(key(row.guildId, row.userId));
      this.logger.log(`Loaded ${this.optedOut.size} privacy opt-outs`);
    } catch (error) {
      this.logger.warn(
        `Could not load opt-outs (table may not exist yet): ${(error as Error).message}`,
      );
    }
  }

  isOptedOut(guildId: string, userId: string): boolean {
    return this.optedOut.has(key(guildId, userId));
  }

  /** /forget-me: delete the member's data here and stop tracking them. */
  async forgetMe(guildId: string, userId: string) {
    const counts = await this.db.forgetUser(guildId, userId);
    await this.db.prisma.privacyOptOut.upsert({
      where: { userId_guildId: { userId, guildId } },
      update: {},
      create: { userId, guildId },
    });
    this.optedOut.add(key(guildId, userId));
    return counts;
  }

  /** Removed from a server: delete its data and forget its opt-outs. */
  async deleteGuild(guildId: string): Promise<void> {
    await this.db.deleteGuildData(guildId);
    await this.db.prisma.privacyOptOut.deleteMany({ where: { guildId } });
    for (const entry of this.optedOut) {
      if (entry.startsWith(`${guildId}:`)) this.optedOut.delete(entry);
    }
  }
}
