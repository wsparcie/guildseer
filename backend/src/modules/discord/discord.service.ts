import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { WriteBufferService } from '../database/write-buffer.service';
import { User, Guild, VoiceState } from '@prisma/client';

@Injectable()
export class DiscordService {
  private readonly logger = new Logger(DiscordService.name);

  constructor(
    private databaseService: DatabaseService,
    private buffer: WriteBufferService,
  ) {}

  async syncUser(discordUser: any): Promise<User> {
    const userData = {
      id: discordUser.id,
      tag: discordUser.tag,
      username: discordUser.username,
      avatar: discordUser.avatar
        ? {
            url: `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`,
            timestamp: new Date(),
          }
        : null,
      status: {
        value: discordUser.presence?.status || 'offline',
        timestamp: new Date(),
      },
      customStatus: discordUser.presence?.activities?.find((a) => a.type === 4)
        ? {
            active: true,
            text: discordUser.presence.activities.find((a) => a.type === 4)
              .state,
            timestamp: new Date(),
          }
        : null,
      activities:
        discordUser.presence?.activities?.map((activity) => ({
          name: activity.name,
          timestamp: new Date(),
        })) || [],
    };

    return this.databaseService.upsertUser(userData);
  }

  async syncGuild(discordGuild: any): Promise<Guild> {
    const guildData = {
      id: discordGuild.id,
      name: {
        value: discordGuild.name,
        timestamp: new Date(),
      },
      description: discordGuild.description
        ? {
            value: discordGuild.description,
            timestamp: new Date(),
          }
        : null,
      textChannels: discordGuild.channels.cache
        .filter((channel) => channel.type === 0)
        .map((channel) => ({
          id: channel.id,
          name: channel.name,
          timestamp: new Date(),
        })),
      voiceChannels: discordGuild.channels.cache
        .filter((channel) => channel.type === 2)
        .map((channel) => ({
          id: channel.id,
          name: channel.name,
          timestamp: new Date(),
        })),
      roles: discordGuild.roles.cache.map((role) => ({
        id: role.id,
        name: role.name,
        timestamp: new Date(),
      })),
    };

    return this.databaseService.upsertGuild(guildData);
  }

  async syncUserGuild(discordMember: any, guildId: string): Promise<void> {
    const userGuildData = {
      userId: discordMember.user.id,
      guildId: guildId,
      guildName: {
        value: discordMember.guild.name,
        timestamp: new Date(),
      },
      joinedAt: discordMember.joinedAt || new Date(),
      leftAt: null,
      roles: discordMember.roles.cache.map((role) => ({
        id: role.id,
        name: role.name,
        timestamp: new Date(),
      })),
    };

    await this.databaseService.upsertUserGuild(userGuildData);
  }

  /** Records a join/leave for the member-growth trend. */
  recordMembership(guildId: string, userId: string, type: 'join' | 'leave'): void {
    this.buffer.enqueueMembershipEvent({ guildId, userId, type });
  }

  /** Marks a member as having left, keeping the membership row for history. */
  async markMemberLeft(guildId: string, userId: string): Promise<void> {
    await this.databaseService.markMemberLeft(guildId, userId);
  }

  async trackVoiceState(voiceState: any): Promise<void> {
    const voiceData = {
      userId: voiceState.member.user.id,
      guildId: voiceState.guild.id,
      channelId: voiceState.channelId,
      channelName: voiceState.channel?.name,
      isActive: !!voiceState.channelId,
      isMuted: voiceState.mute || voiceState.selfMute,
      isDeafened: voiceState.deaf || voiceState.selfDeaf,
      hasCamera: voiceState.selfVideo,
      isStreaming: voiceState.streaming,
      streamName: voiceState.streaming
        ? `Stream by ${voiceState.member.user.username}`
        : null,
    };

    // Buffered and written in batches (WriteBufferService) to survive event floods.
    this.buffer.enqueueVoiceState(voiceData);
  }

  async trackMessage(
    message: any,
    opts: { storeContent?: boolean } = {},
  ): Promise<void> {
    const messageData = {
      id: message.id,
      channelId: message.channel.id,
      content: opts.storeContent === false ? '' : message.content,
      timestamp: message.createdAt,
      hasMedia: message.attachments.size > 0,
      media:
        message.attachments.size > 0
          ? {
              type: message.attachments.first().contentType,
              url: message.attachments.first().url,
              name: message.attachments.first().name,
            }
          : null,
      userId: message.author.id,
      guildId: message.guild.id,
    };

    // Buffered and written in batches (WriteBufferService) to survive event floods.
    this.buffer.enqueueMessage(messageData);
  }
}
