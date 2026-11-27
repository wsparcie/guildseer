import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RedisService } from '../database/redis.service';

/**
 * Reads for the dashboard. Every query is scoped to the guilds the signed-in user can
 * manage (`allowedGuildIds`), so one admin can never read another community's data.
 * Guild-scoped methods throw `NotFoundException` when the guild is not in that set.
 */
@Injectable()
export class ApiService {
  constructor(
    private databaseService: DatabaseService,
    private redisService: RedisService,
  ) {}

  /** Throws unless the guild is one the signed-in user may manage. */
  assertGuildPublic(guildId: string, allowed: string[]): void {
    if (!allowed.includes(guildId)) {
      throw new NotFoundException('Guild not found');
    }
  }

  private assertGuild(guildId: string, allowed: string[]): void {
    this.assertGuildPublic(guildId, allowed);
  }

  async getUsers(limit: number, allowed: string[]) {
    return this.databaseService.prisma.user.findMany({
      take: limit,
      where: {
        userGuilds: { some: { guildId: { in: allowed } } },
      },
      include: {
        userGuilds: {
          where: { guildId: { in: allowed } },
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

  async getGuilds(limit: number, allowed: string[]) {
    return this.databaseService.prisma.guild.findMany({
      take: limit,
      where: { id: { in: allowed } },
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

  async getUser(userId: string, allowed: string[]) {
    const user = await this.databaseService.prisma.user.findFirst({
      where: {
        id: userId,
        userGuilds: { some: { guildId: { in: allowed } } },
      },
      include: {
        userGuilds: {
          where: { guildId: { in: allowed } },
          include: {
            guild: true,
          },
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');
    const stats = await this.getUserStats(userId, allowed);
    return { ...user, stats };
  }

  async getUserGuilds(userId: string, allowed: string[]) {
    return this.databaseService.prisma.userGuild.findMany({
      where: { userId, guildId: { in: allowed } },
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

  async getUserActivity(userId: string, days: number, allowed: string[]) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const [messages, voiceStates, logs] = await Promise.all([
      this.databaseService.prisma.message.findMany({
        where: {
          userId,
          guildId: { in: allowed },
          timestamp: { gte: since },
        },
        orderBy: { timestamp: 'desc' },
      }),
      this.databaseService.prisma.voiceState.findMany({
        where: {
          userId,
          guildId: { in: allowed },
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

  async getGuild(guildId: string, allowed: string[]) {
    this.assertGuild(guildId, allowed);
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

    if (!guild) throw new NotFoundException('Guild not found');
    const stats = await this.getGuildStats(guildId, allowed);
    return { ...guild, stats };
  }

  async getGuildUsers(guildId: string, allowed: string[]) {
    this.assertGuild(guildId, allowed);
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

  async getGuildStats(guildId: string, allowed: string[]) {
    this.assertGuild(guildId, allowed);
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

  async getChannelMessages(
    guildId: string,
    channelId: string,
    days: number,
    allowed: string[],
  ) {
    this.assertGuild(guildId, allowed);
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

  async getLiveUsers(allowed: string[]) {
    const cacheKey = `live:users:${allowed.slice().sort().join(',')}`;
    const cached = await this.redisService.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const users = await this.databaseService.prisma.user.findMany({
      where: {
        updatedAt: {
          gte: new Date(Date.now() - 60000), // Last minute
        },
        userGuilds: { some: { guildId: { in: allowed } } },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });

    await this.redisService.set(cacheKey, JSON.stringify(users), 30);
    return users;
  }

  async getLiveGuild(guildId: string, allowed: string[]) {
    this.assertGuild(guildId, allowed);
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

  private async getUserStats(userId: string, allowed: string[]) {
    const [messageCount, voiceTime] = await Promise.all([
      this.databaseService.prisma.message.count({
        where: { userId, guildId: { in: allowed } },
      }),
      this.databaseService.prisma.voiceState.count({
        where: { userId, guildId: { in: allowed }, isActive: true },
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
