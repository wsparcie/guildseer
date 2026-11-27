import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from './prisma.service';

@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(private prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupOldData(): Promise<void> {
    const now = new Date();
    const DAY = 24 * 60 * 60 * 1000;

    // Messages follow each guild's configured retention (default 30 days).
    const profiles = await this.prisma.guildProfile.findMany({
      select: { guildId: true, retentionDays: true },
    });
    const byDays = new Map<number, string[]>();
    for (const profile of profiles) {
      const days = Math.min(Math.max(profile.retentionDays, 1), 365);
      const list = byDays.get(days) ?? [];
      list.push(profile.guildId);
      byDays.set(days, list);
    }

    let deletedMessages = 0;
    for (const [days, guildIds] of byDays) {
      const cutoff = new Date(now.getTime() - days * DAY);
      const result = await this.prisma.message.deleteMany({
        where: { guildId: { in: guildIds }, timestamp: { lt: cutoff } },
      });
      deletedMessages += result.count;
    }

    // Guilds without a profile keep the default 30 days.
    const profiledIds = new Set(profiles.map((p) => p.guildId));
    const defaultCutoff = new Date(now.getTime() - 30 * DAY);
    deletedMessages += (
      await this.prisma.message.deleteMany({
        where: {
          guildId: { notIn: [...profiledIds] },
          timestamp: { lt: defaultCutoff },
        },
      })
    ).count;

    // Delete voice states older than 7 days
    const voiceCutoff = new Date(now.getTime() - 7 * DAY);
    const deletedVoice = await this.prisma.voiceState.deleteMany({
      where: {
        timestamp: { lt: voiceCutoff },
      },
    });

    // Delete user logs older than 14 days
    const logsCutoff = new Date(now.getTime() - 14 * DAY);
    const deletedUserLogs = await this.prisma.userLog.deleteMany({
      where: {
        timestamp: { lt: logsCutoff },
      },
    });

    const deletedGuildLogs = await this.prisma.guildLog.deleteMany({
      where: {
        timestamp: { lt: logsCutoff },
      },
    });

    const deletedUserGuildLogs = await this.prisma.userGuildLog.deleteMany({
      where: {
        timestamp: { lt: logsCutoff },
      },
    });

    // The AI's conversation memory follows the message retention.
    const deletedAiMessages = await this.prisma.aiMessage.deleteMany({
      where: {
        createdAt: { lt: defaultCutoff },
      },
    });

    // Membership events feed growth trends; keep a longer window (90 days).
    const membershipCutoff = new Date(now.getTime() - 90 * DAY);
    const deletedMembership = await this.prisma.membershipEvent.deleteMany({
      where: { timestamp: { lt: membershipCutoff } },
    });

    this.logger.log(`Cleanup completed:
      AI messages: ${deletedAiMessages.count}
      Messages: ${deletedMessages}
      Voice States: ${deletedVoice.count} 
      User Logs: ${deletedUserLogs.count}
      Guild Logs: ${deletedGuildLogs.count}
      UserGuild Logs: ${deletedUserGuildLogs.count}
      Membership events: ${deletedMembership.count}`);
  }

  @Cron(CronExpression.EVERY_WEEK)
  async cleanupInactiveUsers(): Promise<void> {
    // Archive users not seen in 30 days
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const inactiveUsers = await this.prisma.user.findMany({
      where: {
        updatedAt: { lt: cutoff },
      },
      select: { id: true },
    });

    this.logger.log(`Found ${inactiveUsers.length} inactive users to archive`);
  }
}
