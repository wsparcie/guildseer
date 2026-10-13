import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { User, Guild, UserGuild, Message, VoiceState } from 'generated/prisma';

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

  async createMessage(messageData: any): Promise<Message> {
    return this.prisma.message.create({
      data: messageData,
    });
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
