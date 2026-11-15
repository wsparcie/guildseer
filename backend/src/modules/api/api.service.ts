import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RedisService } from '../database/redis.service';

@Injectable()
export class ApiService {
  constructor(
    private databaseService: DatabaseService,
    private redisService: RedisService,
  ) {}

  async getUsers(limit: number) {
    return this.databaseService.prisma.user.findMany({
      take: limit,
      include: {
        userGuilds: {
          include: {
            guild: true,
          },
        },
        _count: {
          select: {
            messages: true,
            voiceStates: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });
  }

  async getGuilds(limit: number) {
    return this.databaseService.prisma.guild.findMany({
      take: limit,
      include: {
        userGuilds: {
          include: {
            user: true,
          },
        },
        _count: {
          select: {
            messages: true,
            voiceStates: true,
            userGuilds: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });
  }

  async getUser(userId: string) {
    const user = await this.databaseService.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userGuilds: {
          include: {
            guild: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }

    const stats = await this.getUserStats(userId);
    return { ...user, stats };
  }

  async getUserGuilds(userId: string) {
    return await this.databaseService.prisma.userGuild.findMany({
      where: { userId },
      include: {
        guild: {
          include: {
            _count: {
              select: {
                userGuilds: true,
                messages: true,
              },
            },
          },
        },
      },
    });
  }

  async getUserActivity(userId: string, days: number) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const [messages, voiceStates, logs] = await Promise.all([
      this.databaseService.prisma.message.findMany({
        where: {
          userId,
          timestamp: { gte: since },
        },
        orderBy: { timestamp: 'desc' },
      }),
      this.databaseService.prisma.voiceState.findMany({
        where: {
          userId,
          timestamp: { gte: since },
        },
        orderBy: { timestamp: 'desc' },
      }),
      this.databaseService.prisma.userLog.findMany({
        where: {
          userId,
          timestamp: { gte: since },
        },
        orderBy: { timestamp: 'desc' },
      }),
    ]);

    return { messages, voiceStates, logs };
  }

  async getGuild(guildId: string) {
    const guild = await this.databaseService.prisma.guild.findUnique({
      where: { id: guildId },
      include: {
        userGuilds: {
          include: {
            user: true,
          },
        },
        _count: {
          select: {
            messages: true,
            voiceStates: true,
            userGuilds: true,
          },
        },
      },
    });

    if (!guild) {
      throw new NotFoundException(`Guild ${guildId} not found`);
    }

    const stats = await this.getGuildStats(guildId);
    return { ...guild, stats };
  }

  async getGuildUsers(guildId: string) {
    return this.databaseService.prisma.userGuild.findMany({
      where: { guildId },
      include: {
        user: true,
      },
      orderBy: {
        joinedAt: 'desc',
      },
    });
  }

  async getGuildStats(guildId: string) {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalMessages,
      dailyMessages,
      weeklyMessages,
      activeVoiceUsers,
      channelStats,
    ] = await Promise.all([
      this.databaseService.prisma.message.count({
        where: { guildId },
      }),
      this.databaseService.prisma.message.count({
        where: { guildId, timestamp: { gte: dayAgo } },
      }),
      this.databaseService.prisma.message.count({
        where: { guildId, timestamp: { gte: weekAgo } },
      }),
      this.databaseService.prisma.voiceState.count({
        where: {
          guildId,
          isActive: true,
          timestamp: { gte: dayAgo },
        },
      }),
      this.getChannelStats(guildId),
    ]);

    return {
      totalMessages,
      dailyMessages,
      weeklyMessages,
      activeVoiceUsers,
      channelStats,
    };
  }

  async getChannelMessages(guildId: string, channelId: string, days: number) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    return this.databaseService.prisma.message.findMany({
      where: {
        guildId,
        channelId,
        timestamp: { gte: since },
      },
      include: {
        user: true,
      },
      orderBy: {
        timestamp: 'desc',
      },
    });
  }

  async getLiveUsers() {
    const cached = await this.redisService.get('live:users');
    if (cached) return JSON.parse(cached);

    const users = await this.databaseService.prisma.user.findMany({
      where: {
        updatedAt: {
          gte: new Date(Date.now() - 60000), // Last minute
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });

    await this.redisService.set('live:users', JSON.stringify(users), 30);
    return users;
  }

  async getLiveGuild(guildId: string) {
    const cached = await this.redisService.get(`live:guild:${guildId}`);
    if (cached) return JSON.parse(cached);

    const [guild, activeUsers, recentMessages] = await Promise.all([
      this.databaseService.prisma.guild.findUnique({
        where: { id: guildId },
      }),
      this.databaseService.prisma.voiceState.findMany({
        where: {
          guildId,
          isActive: true,
          timestamp: {
            gte: new Date(Date.now() - 60000),
          },
        },
        include: {
          user: true,
        },
      }),
      this.databaseService.prisma.message.findMany({
        where: {
          guildId,
          timestamp: {
            gte: new Date(Date.now() - 300000), // Last 5 minutes
          },
        },
        include: {
          user: true,
        },
        orderBy: {
          timestamp: 'desc',
        },
        take: 50,
      }),
    ]);

    const result = { guild, activeUsers, recentMessages };
    await this.redisService.set(
      `live:guild:${guildId}`,
      JSON.stringify(result),
      10,
    );
    return result;
  }

  private async getUserStats(userId: string) {
    const [messageCount, voiceTime] = await Promise.all([
      this.databaseService.prisma.message.count({
        where: { userId },
      }),
      this.databaseService.prisma.voiceState.count({
        where: { userId, isActive: true },
      }),
    ]);

    return { messageCount, voiceTime };
  }

  private async getChannelStats(guildId: string) {
    const messages = await this.databaseService.prisma.message.groupBy({
      by: ['channelId'],
      where: { guildId },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
    });

    return messages.map((m) => ({
      channelId: m.channelId,
      messageCount: m._count.id,
    }));
  }
}
