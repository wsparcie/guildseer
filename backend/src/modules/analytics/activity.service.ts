import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

/*
 * Activity aggregates for the /stats widget, the AI tools and the dashboard. Counts only:
 * message contents never leave the database through here. Hours and days are in Polish
 * time. The data reaches back as far as retention keeps it: messages 30 days, voice
 * states 7 days, profile changes 14 days.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const TZ = 'Europe/Warsaw';

export const RETENTION_DAYS = { messages: 30, voice: 7, logs: 14 };

export interface ChannelCount {
  channelId: string;
  name: string;
  count: number;
}

export interface VoiceChannelCount {
  channelId: string;
  name: string;
  joins: number;
  members: number;
}

export interface MemberCount {
  userId: string;
  username: string;
  messages: number;
}

const since = (days: number) => new Date(Date.now() - days * DAY_MS);
const clampDays = (days: number, max: number) =>
  Math.min(Math.max(Math.round(days) || 1, 1), max);

@Injectable()
export class ActivityService {
  constructor(private prisma: PrismaService) {}

  /** Headline numbers for a period, plus the same period before it for comparison. */
  async overview(guildId: string, days = 7) {
    const d = clampDays(days, 15);
    const current = { gte: since(d) };
    const previous = { gte: since(2 * d), lt: since(d) };
    const [members, messages, before, active, voiceJoins, voiceMembers] =
      await Promise.all([
        this.prisma.userGuild.count({ where: { guildId, leftAt: null } }),
        this.prisma.message.count({ where: { guildId, timestamp: current } }),
        this.prisma.message.count({ where: { guildId, timestamp: previous } }),
        this.prisma.message.findMany({
          where: { guildId, timestamp: current },
          distinct: ['userId'],
          select: { userId: true },
        }),
        this.prisma.voiceState.count({
          where: {
            guildId,
            isActive: true,
            channelId: { not: null },
            timestamp: { gte: since(Math.min(d, RETENTION_DAYS.voice)) },
          },
        }),
        this.prisma.voiceState.findMany({
          where: {
            guildId,
            isActive: true,
            timestamp: { gte: since(Math.min(d, RETENTION_DAYS.voice)) },
          },
          distinct: ['userId'],
          select: { userId: true },
        }),
      ]);
    return {
      days: d,
      members,
      messages,
      messagesPreviousPeriod: before,
      activeMembers: active.length,
      voiceJoins,
      voiceMembers: voiceMembers.length,
    };
  }

  /** Messages per calendar day, oldest first, including days without messages. */
  async daily(guildId: string, days = 7, userId?: string) {
    const d = clampDays(days, RETENTION_DAYS.messages);
    const rows = await this.prisma.$queryRaw<{ day: string; count: number }[]>`
      SELECT to_char((timestamp AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day,
        count(*)::int AS count
      FROM messages
      WHERE "guildId" = ${guildId} AND timestamp >= ${since(d)}
        ${userId ? Prisma.sql`AND "userId" = ${userId}` : Prisma.empty}
      GROUP BY day`;
    const counts = new Map(rows.map((r) => [r.day, r.count]));
    return Array.from({ length: d }, (_, i) => {
      const day = localDay(new Date(Date.now() - (d - 1 - i) * DAY_MS));
      return { day, count: counts.get(day) ?? 0 };
    });
  }

  /**
   * Messages per calendar day from the continuous aggregate (`guild_daily_message_counts`),
   * which keeps daily counts past raw-message retention. Days are UTC. Falls back to the
   * raw query on databases without the aggregate.
   */
  async dailyLongTerm(guildId: string, days = 90) {
    const d = Math.min(Math.max(Math.round(days) || 1, 1), 365);
    try {
      return await this.prisma.$queryRaw<{ day: string; count: number }[]>`
        SELECT to_char(day, 'YYYY-MM-DD') AS day, sum(count)::int AS count
        FROM guild_daily_message_counts
        WHERE "guildId" = ${guildId} AND day >= ${since(d)}
        GROUP BY day ORDER BY day`;
    } catch {
      return this.daily(guildId, Math.min(d, RETENTION_DAYS.messages));
    }
  }

  /**
   * Joins and leaves per day, for member growth and retention. Empty days are filled
   * with zeros. Falls back to an empty series if the events table is missing.
   */
  async memberTrend(guildId: string, days = 30) {
    const d = Math.min(Math.max(Math.round(days) || 1, 1), 365);
    let rows: { day: string; joins: number; leaves: number }[] = [];
    try {
      rows = await this.prisma.$queryRaw<
        { day: string; joins: number; leaves: number }[]
      >`
        SELECT to_char((timestamp AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day,
          count(*) FILTER (WHERE type = 'join')::int AS joins,
          count(*) FILTER (WHERE type = 'leave')::int AS leaves
        FROM membership_events
        WHERE "guildId" = ${guildId} AND timestamp >= ${since(d)}
        GROUP BY day ORDER BY day`;
    } catch {
      rows = [];
    }
    const byDay = new Map(rows.map((r) => [r.day, r]));
    return Array.from({ length: d }, (_, i) => {
      const day = localDay(new Date(Date.now() - (d - 1 - i) * DAY_MS));
      const row = byDay.get(day);
      return { day, joins: row?.joins ?? 0, leaves: row?.leaves ?? 0 };
    });
  }

  /**
   * Messages per (weekday, hour) for a 7x24 heatmap. Weekday index 0 = Monday, hour
   * index 0 = midnight, Polish time. Empty cells are 0.
   */
  async heatmap(guildId: string, days = 14, userId?: string) {
    const d = clampDays(days, RETENTION_DAYS.messages);
    const local = Prisma.sql`((timestamp AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})`;
    const filter = Prisma.sql`"guildId" = ${guildId} AND timestamp >= ${since(d)}
      ${userId ? Prisma.sql`AND "userId" = ${userId}` : Prisma.empty}`;
    const rows = await this.prisma.$queryRaw<
      { wd: number; hr: number; count: number }[]
    >`
      SELECT extract(isodow FROM ${local})::int - 1 AS wd,
        extract(hour FROM ${local})::int AS hr,
        count(*)::int AS count
      FROM messages WHERE ${filter} GROUP BY wd, hr`;
    const matrix = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
    for (const r of rows) {
      if (r.wd >= 0 && r.wd < 7 && r.hr >= 0 && r.hr < 24) {
        matrix[r.wd][r.hr] = r.count;
      }
    }
    return matrix;
  }

  /** Messages by hour of day (0-23) and by weekday (Monday first). */
  async rhythm(guildId: string, days = 14, userId?: string) {
    const d = clampDays(days, RETENTION_DAYS.messages);
    const local = Prisma.sql`((timestamp AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})`;
    const filter = Prisma.sql`"guildId" = ${guildId} AND timestamp >= ${since(d)}
      ${userId ? Prisma.sql`AND "userId" = ${userId}` : Prisma.empty}`;
    const [hours, weekdays] = await Promise.all([
      this.prisma.$queryRaw<{ k: number; count: number }[]>`
        SELECT extract(hour FROM ${local})::int AS k, count(*)::int AS count
        FROM messages WHERE ${filter} GROUP BY k`,
      this.prisma.$queryRaw<{ k: number; count: number }[]>`
        SELECT extract(isodow FROM ${local})::int AS k, count(*)::int AS count
        FROM messages WHERE ${filter} GROUP BY k`,
    ]);
    const fill = (
      rows: { k: number; count: number }[],
      n: number,
      offset: number,
    ) => {
      const out = new Array<number>(n).fill(0);
      for (const r of rows) out[r.k - offset] = r.count;
      return out;
    };
    return {
      days: d,
      byHour: fill(hours, 24, 0),
      byWeekday: fill(weekdays, 7, 1),
    };
  }

  /** Text channels by messages, with names from the guild snapshot. */
  async topChannels(guildId: string, days = 7, limit = 5, userId?: string) {
    const d = clampDays(days, RETENTION_DAYS.messages);
    const [rows, guild] = await Promise.all([
      this.prisma.message.groupBy({
        by: ['channelId'],
        where: {
          guildId,
          timestamp: { gte: since(d) },
          ...(userId && { userId }),
        },
        _count: { _all: true },
        orderBy: { _count: { channelId: 'desc' } },
        take: Math.min(limit, 25),
      }),
      this.prisma.guild.findUnique({
        where: { id: guildId },
        select: { textChannels: true },
      }),
    ]);
    const names = channelNames(guild?.textChannels);
    return rows.map(
      (r): ChannelCount => ({
        channelId: r.channelId,
        name: names.get(r.channelId) ?? r.channelId,
        count: r._count._all,
      }),
    );
  }

  /** Voice channels by joins (and distinct members) over at most the voice retention. */
  async voiceChannels(guildId: string, days = 7, limit = 5, userId?: string) {
    const d = clampDays(days, RETENTION_DAYS.voice);
    return this.prisma.$queryRaw<VoiceChannelCount[]>`
      SELECT "channelId", max("channelName") AS name, count(*)::int AS joins,
        count(DISTINCT "userId")::int AS members
      FROM voice_states
      WHERE "guildId" = ${guildId} AND "isActive" AND "channelId" IS NOT NULL
        AND timestamp >= ${since(d)}
        ${userId ? Prisma.sql`AND "userId" = ${userId}` : Prisma.empty}
      GROUP BY "channelId"
      ORDER BY joins DESC
      LIMIT ${Math.min(limit, 25)}`;
  }

  async topMembers(
    guildId: string,
    days = 7,
    limit = 10,
  ): Promise<MemberCount[]> {
    const d = clampDays(days, RETENTION_DAYS.messages);
    return this.prisma.$queryRaw<MemberCount[]>`
      SELECT m."userId", coalesce(u.username, m."userId") AS username, count(*)::int AS messages
      FROM messages m LEFT JOIN users u ON u.id = m."userId"
      WHERE m."guildId" = ${guildId} AND m.timestamp >= ${since(d)}
      GROUP BY m."userId", u.username
      ORDER BY messages DESC
      LIMIT ${Math.min(limit, 25)}`;
  }

  /**
   * One member on one server: profile, message counts, when they write, where, voice,
   * and what they did (games and apps from presence changes) and when they came online.
   */
  async member(guildId: string, userId: string) {
    const [user, membership, week, month, first, last, logs] =
      await Promise.all([
        this.prisma.user.findUnique({ where: { id: userId } }),
        this.prisma.userGuild.findUnique({
          where: { userId_guildId: { userId, guildId } },
        }),
        this.prisma.message.count({
          where: { guildId, userId, timestamp: { gte: since(7) } },
        }),
        this.prisma.message.count({
          where: { guildId, userId, timestamp: { gte: since(30) } },
        }),
        this.prisma.message.findFirst({
          where: { guildId, userId },
          orderBy: { timestamp: 'asc' },
          select: { timestamp: true },
        }),
        this.prisma.message.findFirst({
          where: { guildId, userId },
          orderBy: { timestamp: 'desc' },
          select: { timestamp: true },
        }),
        this.prisma.userLog.findMany({
          where: {
            userId,
            field: { in: ['activities', 'status'] },
            timestamp: { gte: since(RETENTION_DAYS.logs) },
          },
          select: { field: true, newValue: true, timestamp: true },
        }),
      ]);
    if (!user) return null;

    const activities = new Map<string, number>();
    const onlineHours = new Array<number>(24).fill(0);
    for (const log of logs) {
      if (log.field === 'activities' && Array.isArray(log.newValue)) {
        for (const a of log.newValue as { name?: string }[]) {
          if (a?.name)
            activities.set(a.name, (activities.get(a.name) ?? 0) + 1);
        }
      }
      const status = (log.newValue as { value?: string } | null)?.value;
      if (log.field === 'status' && status && status !== 'offline') {
        onlineHours[localHour(log.timestamp)]++;
      }
    }

    return {
      userId,
      username: user.username,
      status: (user.status as { value?: string } | null)?.value ?? 'unknown',
      customStatus:
        (user.customStatus as { text?: string } | null)?.text ?? null,
      currentActivities: (user.activities as { name?: string }[])
        .map((a) => a?.name)
        .filter(Boolean),
      joinedServer: membership?.joinedAt ?? null,
      roles: ((membership?.roles ?? []) as { name?: string }[])
        .map((r) => r?.name)
        .filter((n) => n && n !== '@everyone'),
      messagesLast7Days: week,
      messagesLast30Days: month,
      firstMessageInData: first?.timestamp ?? null,
      lastMessage: last?.timestamp ?? null,
      // Presence changes over the last 14 days: how often each game or app showed up
      frequentActivities: [...activities.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, times]) => ({ name, times })),
      // Hours (Polish time) when the member came online, from status changes
      comesOnlineByHour: onlineHours,
    };
  }

  /** A member of a guild by mention, id or (part of a) name, from the stored data. */
  async findMember(guildId: string, query: string) {
    const id = query.match(/\d{15,22}/)?.[0];
    const where = id
      ? { guildId, userId: id }
      : {
          guildId,
          user: {
            username: {
              contains: query.replace(/^@/, ''),
              mode: 'insensitive' as const,
            },
          },
        };
    const hit = await this.prisma.userGuild.findFirst({
      where,
      include: { user: true },
    });
    return hit ? { userId: hit.userId, username: hit.user.username } : null;
  }

  /** Round-trip to the database, in milliseconds. */
  async databaseLatency(): Promise<number> {
    const start = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    return Date.now() - start;
  }
}

function channelNames(channels: Prisma.JsonValue[] | undefined) {
  const names = new Map<string, string>();
  for (const c of (channels ?? []) as { id?: string; name?: string }[]) {
    if (c?.id && c.name) names.set(c.id, c.name);
  }
  return names;
}

const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const HOUR_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  hourCycle: 'h23',
});

/** YYYY-MM-DD of a moment in Polish time */
export function localDay(date: Date): string {
  return DAY_FORMAT.format(date);
}

export function localHour(date: Date): number {
  return Number(HOUR_FORMAT.format(date));
}
