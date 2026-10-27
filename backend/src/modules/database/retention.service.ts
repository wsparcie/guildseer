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

    // Delete messages older than 30 days
    const messagesCutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const deletedMessages = await this.prisma.message.deleteMany({
      where: {
        timestamp: { lt: messagesCutoff },
      },
    });

    // Delete voice states older than 7 days
    const voiceCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const deletedVoice = await this.prisma.voiceState.deleteMany({
      where: {
        timestamp: { lt: voiceCutoff },
      },
    });

    // Delete user logs older than 14 days
    const logsCutoff = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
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
        createdAt: { lt: messagesCutoff },
      },
    });

    this.logger.log(`Cleanup completed:
      AI messages: ${deletedAiMessages.count}
      Messages: ${deletedMessages.count}
      Voice States: ${deletedVoice.count} 
      User Logs: ${deletedUserLogs.count}
      Guild Logs: ${deletedGuildLogs.count}
      UserGuild Logs: ${deletedUserGuildLogs.count}`);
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
