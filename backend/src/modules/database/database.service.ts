import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { User, Guild, UserGuild, Message, VoiceState } from '@prisma/client';

@Injectable()
export class DatabaseService {
  private readonly logger = new Logger(DatabaseService.name);

  constructor(public prisma: PrismaService) {}

  async upsertUser(userData: any): Promise<User> {
    const existingUser = await this.prisma.user.findUnique({
      where: { id: userData.id },
    });

    if (existingUser) {
      await this.logUserChanges(existingUser, userData);
    }

    const updateData = Object.fromEntries(
      Object.entries(userData).filter(([, value]) => value !== undefined),
    );

    const createData = {
      id: userData.id,
      username: userData.username,
      tag: (userData.tag as string) || '', // Explicit type casting
      avatar: userData.avatar,
      status: userData.status,
      customStatus: userData.customStatus,
      activities: userData.activities || [],
    };

    return this.prisma.user.upsert({
      where: { id: userData.id },
      update: updateData,
      create: createData,
    });
  }

  async upsertGuild(guildData: any): Promise<Guild> {
    const existingGuild = await this.prisma.guild.findUnique({
      where: { id: guildData.id },
    });

    if (existingGuild) {
      await this.logGuildChanges(existingGuild, guildData);
    }

    return this.prisma.guild.upsert({
      where: { id: guildData.id },
      update: guildData,
      create: guildData,
    });
  }

  async upsertUserGuild(userGuildData: any): Promise<UserGuild> {
    const existingUserGuild = await this.prisma.userGuild.findUnique({
      where: {
        userId_guildId: {
          userId: userGuildData.userId,
          guildId: userGuildData.guildId,
        },
      },
    });

    if (existingUserGuild) {
      await this.logUserGuildChanges(existingUserGuild, userGuildData);
    }

    return this.prisma.userGuild.upsert({
      where: {
        userId_guildId: {
          userId: userGuildData.userId,
          guildId: userGuildData.guildId,
        },
      },
      update: userGuildData,
      create: userGuildData,
    });
  }

  async removeMembership(guildId: string, userId: string): Promise<void> {
    await this.prisma.userGuild.deleteMany({ where: { userId, guildId } });
  }

  async createMessage(messageData: any): Promise<Message> {
    return this.prisma.message.create({
      data: messageData,
    });
  }

  async deleteGuildData(guildId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.message.deleteMany({ where: { guildId } }),
      this.prisma.voiceState.deleteMany({ where: { guildId } }),
      this.prisma.membershipEvent.deleteMany({ where: { guildId } }),
      this.prisma.userGuildLog.deleteMany({ where: { guildId } }),
      this.prisma.guildLog.deleteMany({ where: { guildId } }),
      this.prisma.guildNote.deleteMany({ where: { guildId } }),
      this.prisma.userNote.deleteMany({ where: { guildId } }),
      this.prisma.aiMessage.deleteMany({ where: { guildId } }),
      this.prisma.guildProfile.deleteMany({ where: { guildId } }),
      this.prisma.userGuild.deleteMany({ where: { guildId } }),
      this.prisma.guild.delete({ where: { id: guildId } }),
    ]);
    // The continuous aggregate keeps long-term daily counts derived from the raw rows
    // we just deleted. Best-effort purge so a deleted server's history does not linger
    // there; some TimescaleDB versions reject DML on the aggregate, in which case the
    // raw deletion plus the next refresh handles the recent buckets.
    try {
      await this.prisma.$executeRawUnsafe(
        'DELETE FROM guild_daily_message_counts WHERE "guildId" = $1',
        guildId,
      );
    } catch (error) {
      this.logger.warn(
        `Could not purge daily aggregate for guild ${guildId}: ${(error as Error).message}`,
      );
    }
    this.logger.log(`Deleted all data for guild ${guildId}`);
  }

  async forgetUser(guildId: string, userId: string) {
    const [
      messages,
      voiceStates,
      userGuild,
      userGuildLogs,
      userNotes,
      aiMessages,
    ] = await this.prisma.$transaction([
      this.prisma.message.deleteMany({ where: { userId, guildId } }),
      this.prisma.voiceState.deleteMany({ where: { userId, guildId } }),
      this.prisma.userGuild.deleteMany({ where: { userId, guildId } }),
      this.prisma.userGuildLog.deleteMany({ where: { userId, guildId } }),
      this.prisma.userNote.deleteMany({ where: { userId, guildId } }),
      this.prisma.aiMessage.deleteMany({ where: { userId, guildId } }),
    ]);

    const remaining = await this.prisma.userGuild.count({ where: { userId } });
    // The global profile/presence change log is the member's own data and has no guild
    // dimension, so a /forget-me must clear it instead of leaving it readable via any
    // other server. Delete it even when the member is still in other guilds.
    const userLogs = (
      await this.prisma.userLog.deleteMany({ where: { userId } })
    ).count;
    let userDeleted = false;
    if (remaining === 0) {
      await this.prisma.user.delete({ where: { id: userId } });
      userDeleted = true;
    }

    return {
      messages: messages.count,
      voiceStates: voiceStates.count,
      memberships: userGuild.count,
      changeLogs: userGuildLogs.count + userLogs,
      notes: userNotes.count,
      aiMessages: aiMessages.count,
      userDeleted,
    };
  }

  async createVoiceState(voiceData: any): Promise<VoiceState> {
    return this.prisma.voiceState.create({
      data: voiceData,
    });
  }

  private async logUserChanges(existing: any, updated: any) {
    const changes = this.detectChanges(existing, updated);

    for (const change of changes) {
      await this.prisma.userLog.create({
        data: {
          userId: updated.id,
          field: change.field,
          oldValue: change.oldValue,
          newValue: change.newValue ?? JSON.stringify(null), // Convert null to JSON null
        },
      });
    }
  }

  private async logGuildChanges(existing: Guild, updated: any): Promise<void> {
    const changes = this.detectChanges(existing, updated);

    for (const change of changes) {
      await this.prisma.guildLog.create({
        data: {
          guildId: existing.id,
          field: change.field,
          oldValue: change.oldValue,
          newValue: change.newValue ?? JSON.stringify(null),
        },
      });
    }
  }

  private async logUserGuildChanges(
    existing: UserGuild,
    updated: any,
  ): Promise<void> {
    const changes = this.detectChanges(existing, updated);

    for (const change of changes) {
      await this.prisma.userGuildLog.create({
        data: {
          userId: existing.userId,
          guildId: existing.guildId,
          field: change.field,
          oldValue: change.oldValue,
          newValue: change.newValue ?? JSON.stringify(null),
        },
      });
    }
  }

  private detectChanges(
    existing: any,
    updated: any,
  ): Array<{ field: string; oldValue: any; newValue: any }> {
    const changes: Array<{ field: string; oldValue: any; newValue: any }> = [];

    for (const [key, value] of Object.entries(updated)) {
      if (key === 'updatedAt') continue;

      const existingValue = existing[key];
      if (JSON.stringify(existingValue) !== JSON.stringify(value)) {
        changes.push({
          field: key,
          oldValue: existingValue,
          newValue: value ?? JSON.stringify(null),
        });
      }
    }

    return changes;
  }
}
