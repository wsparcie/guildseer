import { Injectable, NotFoundException } from '@nestjs/common';
import { GuildProfile } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { RedisService } from '../database/redis.service';
import { ActivityService } from '../analytics/activity.service';
import { GuildProfileService } from '../ai/guild-profile.service';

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
    private activity: ActivityService,
    private profiles: GuildProfileService,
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

  /** As assertGuild, and also requires that the bot actually tracks the guild. */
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

  async getSettings(
    guildId: string,
    allowed: string[],
  ): Promise<GuildProfile> {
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

  /**
   * A guild's own stats as a downloadable file. JSON has the full shape; CSV is a
   * long-format table (section,label,value). Counts only, never message text.
   */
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

/** Long-format CSV (section,label,value) with RFC 4180 quoting. */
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

/** A filesystem-safe base name for the download. */
function safeFilename(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}
