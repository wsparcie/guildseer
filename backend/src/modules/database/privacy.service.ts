import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from './database.service';

function key(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}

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
      this.logger.error(
        `Failed to load privacy opt-outs: ${(error as Error).message}`,
      );
      throw error;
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
    return counts;
  }

  async deleteGuild(guildId: string): Promise<void> {
    await this.db.deleteGuildData(guildId);
    await this.db.prisma.privacyOptOut.deleteMany({ where: { guildId } });
    for (const entry of this.optedOut) {
      if (entry.startsWith(`${guildId}:`)) this.optedOut.delete(entry);
    }
  }
}
