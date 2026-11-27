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

    // Filter out undefined values for update
    const updateData = Object.fromEntries(
      Object.entries(userData).filter(([_, value]) => value !== undefined),
    );

    // Prepare create data with required fields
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
      // Log changes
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
      // Log changes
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

  /** Marks a membership as left (soft leave); the row is kept for history. */
  async markMemberLeft(guildId: string, userId: string): Promise<void> {
    await this.prisma.userGuild.updateMany({
      where: { userId, guildId },
      data: { leftAt: new Date() },
    });
  }

  async createMessage(messageData: any): Promise<Message> {
    return this.prisma.message.create({
      data: messageData,
    });
  }

  /**
   * Deletes every row belonging to a guild: activity, memberships, change logs, AI
   * notes and memory, then the guild itself. Called when the bot is removed from a
   * server so no data is kept past the point of consent.
   */
  async deleteGuildData(guildId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.message.deleteMany({ where: { guildId } }),
      this.prisma.voiceState.deleteMany({ where: { guildId } }),
      this.prisma.userGuildLog.deleteMany({ where: { guildId } }),
      this.prisma.guildLog.deleteMany({ where: { guildId } }),
      this.prisma.guildNote.deleteMany({ where: { guildId } }),
      this.prisma.userNote.deleteMany({ where: { guildId } }),
      this.prisma.aiMessage.deleteMany({ where: { guildId } }),
      this.prisma.guildProfile.deleteMany({ where: { guildId } }),
      this.prisma.userGuild.deleteMany({ where: { guildId } }),
      this.prisma.guild.delete({ where: { id: guildId } }),
    ]);
    this.logger.log(`Deleted all data for guild ${guildId}`);
  }

  /**
   * Deletes a member's data in one guild (the /forget-me opt-out). When the member is
   * in no other tracked guild, their global profile and change log go too.
   */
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
    let userLogs = 0;
    let userDeleted = false;
    if (remaining === 0) {
      userLogs = (await this.prisma.userLog.deleteMany({ where: { userId } }))
        .count;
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
