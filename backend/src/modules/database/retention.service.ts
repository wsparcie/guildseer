import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from './prisma.service';

export const RETENTION_DAYS = {
  messageDefault: 365,
  messageMin: 1,
  messageMax: 365,
  voice: 7,
  logs: 14,
  aiMessage: 30,
  membership: 90,
  inactiveUser: 30,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(private prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupOldData(): Promise<void> {
    const now = new Date();

    const profiles = await this.prisma.guildProfile.findMany({
      select: { guildId: true, retentionDays: true },
    });
    const byDays = new Map<number, string[]>();
    for (const profile of profiles) {
      const days = Math.min(
        Math.max(profile.retentionDays, RETENTION_DAYS.messageMin),
        RETENTION_DAYS.messageMax,
      );
      const list = byDays.get(days) ?? [];
      list.push(profile.guildId);
      byDays.set(days, list);
    }

    let deletedMessages = 0;
    for (const [days, guildIds] of byDays) {
      const cutoff = new Date(now.getTime() - days * DAY_MS);
      const result = await this.prisma.message.deleteMany({
        where: { guildId: { in: guildIds }, timestamp: { lt: cutoff } },
      });
      deletedMessages += result.count;
    }

    const optedIn = await this.prisma.guildProfile.findMany({
      where: { storeContent: true },
      select: { guildId: true },
    });
    const clearedContent = (
      await this.prisma.message.updateMany({
        where: {
          content: { not: '' },
          guildId: { notIn: optedIn.map((p) => p.guildId) },
        },
        data: { content: '' },
      })
    ).count;

    const profiledIds = new Set(profiles.map((p) => p.guildId));
    const defaultCutoff = new Date(
      now.getTime() - RETENTION_DAYS.messageDefault * DAY_MS,
    );
    deletedMessages += (
      await this.prisma.message.deleteMany({
        where: {
          guildId: { notIn: [...profiledIds] },
          timestamp: { lt: defaultCutoff },
        },
      })
    ).count;

    const voiceCutoff = new Date(now.getTime() - RETENTION_DAYS.voice * DAY_MS);
    const deletedVoice = await this.prisma.voiceState.deleteMany({
      where: {
        timestamp: { lt: voiceCutoff },
      },
    });

    const logsCutoff = new Date(now.getTime() - RETENTION_DAYS.logs * DAY_MS);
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

    const aiCutoff = new Date(
      now.getTime() - RETENTION_DAYS.aiMessage * DAY_MS,
    );
    const deletedAiMessages = await this.prisma.aiMessage.deleteMany({
      where: {
        createdAt: { lt: aiCutoff },
      },
    });

    const membershipCutoff = new Date(
      now.getTime() - RETENTION_DAYS.membership * DAY_MS,
    );
    const deletedMembership = await this.prisma.membershipEvent.deleteMany({
      where: { timestamp: { lt: membershipCutoff } },
    });

    this.logger.log(`Cleanup completed:
      AI messages: ${deletedAiMessages.count}
      Messages: ${deletedMessages}
      Message texts cleared: ${clearedContent}
      Voice States: ${deletedVoice.count}
      User Logs: ${deletedUserLogs.count}
      Guild Logs: ${deletedGuildLogs.count}
      UserGuild Logs: ${deletedUserGuildLogs.count}
      Membership events: ${deletedMembership.count}`);
  }

  @Cron(CronExpression.EVERY_WEEK)
  async reportInactiveUsers(): Promise<void> {
    const cutoff = new Date(Date.now() - RETENTION_DAYS.inactiveUser * DAY_MS);

    const inactiveUsers = await this.prisma.user.findMany({
      where: {
        updatedAt: { lt: cutoff },
      },
      select: { id: true },
    });

    this.logger.log(
      `Found ${inactiveUsers.length} inactive users (report only)`,
    );
  }
}
