import { Injectable, NotFoundException } from '@nestjs/common';
import { GuildProfile } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { RedisService } from '../database/redis.service';
import { ActivityService } from '../analytics/activity.service';
import { GuildProfileService } from '../ai/guild-profile.service';

@Injectable()
export class ApiService {
  constructor(
    private databaseService: DatabaseService,
    private redisService: RedisService,
    private activity: ActivityService,
    private profiles: GuildProfileService,
  ) {}

  assertGuildPublic(guildId: string, allowed: string[]): void {
    if (!allowed.includes(guildId)) {
      throw new NotFoundException('Guild not found');
    }
  }

  private assertGuild(guildId: string, allowed: string[]): void {
    this.assertGuildPublic(guildId, allowed);
  }

  private async assertGuildExists(
    guildId: string,
    allowed: string[],
  ): Promise<void> {
    this.assertGuild(guildId, allowed);
    const guild = await this.databaseService.prisma.guild.findUnique({
      where: { id: guildId },
      select: { id: true },
    });
    if (!guild) throw new NotFoundException(`Guild ${guildId} not found`);
  }

  async getSettings(guildId: string, allowed: string[]): Promise<GuildProfile> {
    await this.assertGuildExists(guildId, allowed);
    return this.profiles.get(guildId);
  }

  async updateSettings(
    guildId: string,
    allowed: string[],
    patch: Partial<
      Pick<
        GuildProfile,
        | 'language'
        | 'tone'
        | 'aiEnabled'
        | 'aiChannelIds'
        | 'storeContent'
        | 'retentionDays'
        | 'excludedChannelIds'
        | 'skipNsfw'
      >
    >,
  ): Promise<GuildProfile> {
    await this.assertGuildExists(guildId, allowed);
    return this.profiles.update(guildId, patch);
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

    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }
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
    // The target must belong to at least one guild the caller administers. `user_logs`
    // has no guild dimension, so without this gate any session (even with no admin
    // guilds) could read an arbitrary Discord user's global profile/presence history.
    const sharesGuild = await this.databaseService.prisma.userGuild.findFirst({
      where: { userId, guildId: { in: allowed } },
      select: { userId: true },
    });
    if (!sharesGuild) {
      throw new NotFoundException(`User ${userId} not found`);
    }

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

    if (!guild) {
      throw new NotFoundException(`Guild ${guildId} not found`);
    }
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

  async guildExport(
    guildId: string,
    allowed: string[],
    format: 'json' | 'csv',
  ) {
    const guild = await this.getGuild(guildId, allowed);
    const [overview, daily, longTerm, rhythm, channels, voice, members] =
      await Promise.all([
        this.activity.overview(guildId, 30),
        this.activity.daily(guildId, 30),
        this.activity.dailyLongTerm(guildId, 365),
        this.activity.rhythm(guildId, 30),
        this.activity.topChannels(guildId, 30, 20),
        this.activity.voiceChannels(guildId, 7, 20),
        this.activity.topMembers(guildId, 30, 20),
      ]);
    const name = (guild.name as { value?: string } | null)?.value ?? guildId;
    const data = {
      guild: { id: guildId, name },
      generatedAt: new Date().toISOString(),
      overview,
      messagesPerDay: daily,
      longTermMessagesPerDay: longTerm,
      rhythm,
      topTextChannels: channels,
      topVoiceChannels: voice,
      topMembers: members,
    };
    const base = safeFilename(name, guildId);

    if (format === 'csv') {
      return {
        contentType: 'text/csv; charset=utf-8',
        filename: `${base}-stats.csv`,
        body: toCsv(data),
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      filename: `${base}-stats.json`,
      body: JSON.stringify(data, null, 2),
    };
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

interface ExportData {
  guild: { id: string; name: string };
  generatedAt: string;
  overview: Record<string, number>;
  messagesPerDay: { day: string; count: number }[];
  longTermMessagesPerDay: { day: string; count: number }[];
  rhythm: { byHour: number[]; byWeekday: number[] };
  topTextChannels: { name: string; count: number }[];
  topVoiceChannels: { name: string; joins: number; members: number }[];
  topMembers: { username: string; messages: number }[];
}

function toCsv(data: ExportData): string {
  const rows: string[][] = [['section', 'label', 'value']];
  const push = (section: string, label: string, value: unknown) =>
    rows.push([section, label, String(value)]);

  for (const [key, value] of Object.entries(data.overview)) {
    push('overview', key, value);
  }
  for (const row of data.messagesPerDay) {
    push('messages_per_day', row.day, row.count);
  }
  for (const row of data.longTermMessagesPerDay) {
    push('messages_per_day_long_term', row.day, row.count);
  }
  data.rhythm.byHour?.forEach((count, hour) =>
    push('messages_by_hour', String(hour), count),
  );
  data.rhythm.byWeekday?.forEach((count, weekday) =>
    push('messages_by_weekday', String(weekday + 1), count),
  );
  for (const channel of data.topTextChannels) {
    push('text_channel', `#${channel.name}`, channel.count);
  }
  for (const channel of data.topVoiceChannels) {
    push(
      'voice_channel',
      `#${channel.name}`,
      `joins=${channel.joins}; members=${channel.members}`,
    );
  }
  for (const member of data.topMembers) {
    push('member', member.username, member.messages);
  }

  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function safeFilename(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}
