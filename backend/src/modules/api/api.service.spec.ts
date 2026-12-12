import { NotFoundException } from '@nestjs/common';
import { ApiService } from './api.service';

describe('ApiService', () => {
  let service: ApiService;
  let prisma: any;
  let redis: { get: jest.Mock; set: jest.Mock };
  let activity: any;
  let profiles: any;
  const allowed = ['g1', 'g2'];

  beforeEach(() => {
    prisma = {
      user: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      guild: { findMany: jest.fn(), findUnique: jest.fn() },
      message: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      voiceState: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      userLog: { findMany: jest.fn().mockResolvedValue([]) },
      userGuild: { findMany: jest.fn(), findFirst: jest.fn() },
    };
    redis = { get: jest.fn(), set: jest.fn() };
    activity = {
      overview: jest.fn().mockResolvedValue({ members: 2, messages: 10 }),
      daily: jest.fn().mockResolvedValue([{ day: '2026-01-01', count: 10 }]),
      dailyLongTerm: jest
        .fn()
        .mockResolvedValue([{ day: '2025-06-01', count: 5 }]),
      rhythm: jest
        .fn()
        .mockResolvedValue({ byHour: new Array(24).fill(0), byWeekday: [] }),
      topChannels: jest
        .fn()
        .mockResolvedValue([{ channelId: 'c1', name: 'general', count: 10 }]),
      voiceChannels: jest.fn().mockResolvedValue([]),
      topMembers: jest
        .fn()
        .mockResolvedValue([{ userId: 'u1', username: 'bob', messages: 10 }]),
    };
    profiles = {
      get: jest.fn().mockResolvedValue({
        guildId: 'g1',
        language: 'pl',
        tone: 'friendly',
        aiEnabled: true,
        aiChannelIds: [],
        storeContent: true,
        retentionDays: 30,
        excludedChannelIds: [],
        skipNsfw: true,
      }),
      update: jest.fn().mockResolvedValue({ guildId: 'g1' }),
    };
    service = new ApiService(
      { prisma } as any,
      redis as any,
      activity,
      profiles,
    );
  });

  it('scopes getUsers to the managed guilds', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: '1' }]);
    await expect(service.getUsers(5, allowed)).resolves.toEqual([{ id: '1' }]);
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 5,
        orderBy: { updatedAt: 'desc' },
        where: { userGuilds: { some: { guildId: { in: allowed } } } },
      }),
    );
  });

  it('scopes getGuilds to the managed guilds', async () => {
    prisma.guild.findMany.mockResolvedValue([]);
    await service.getGuilds(7, allowed);
    expect(prisma.guild.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 7,
        where: { id: { in: allowed } },
      }),
    );
  });

  it('getUser only finds members of a managed guild and merges stats', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'u1', username: 'bob' });
    prisma.message.count.mockResolvedValue(12);
    prisma.voiceState.count.mockResolvedValue(3);
    const result = await service.getUser('u1', allowed);
    expect(result).toEqual({
      id: 'u1',
      username: 'bob',
      stats: { messageCount: 12, voiceTime: 3 },
    });
    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u1', userGuilds: { some: { guildId: { in: allowed } } } },
      }),
    );
    expect(prisma.message.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', guildId: { in: allowed } },
      }),
    );
  });

  it('getUser returns 404 for a user outside the managed guilds or missing', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(service.getUser('u2', allowed)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('getUserActivity scopes messages and voice to the managed guilds', async () => {
    prisma.userGuild.findFirst.mockResolvedValue({ userId: 'u1' });
    prisma.message.findMany.mockResolvedValue([{ id: 'm' }]);
    const result = await service.getUserActivity('u1', 2, allowed);
    expect(result).toEqual({
      messages: [{ id: 'm' }],
      voiceStates: [],
      logs: [],
    });
    expect(prisma.userGuild.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', guildId: { in: allowed } },
      }),
    );
    expect(prisma.message.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ guildId: { in: allowed } }),
      }),
    );
  });

  it('getUserActivity 404s for a user who shares no managed guild', async () => {
    prisma.userGuild.findFirst.mockResolvedValue(null);
    await expect(
      service.getUserActivity('u2', 7, allowed),
    ).rejects.toBeInstanceOf(NotFoundException);
    // The unscoped global log table must not be read for a non-member.
    expect(prisma.userLog.findMany).not.toHaveBeenCalled();
  });

  it('throws 404 when a guild-scoped read targets an unmanaged guild', async () => {
    await expect(service.getGuild('g9', allowed)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.getGuildUsers('g9', allowed)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.getGuildStats('g9', allowed)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.getChannelMessages('g9', 'c1', 7, allowed),
    ).rejects.toThrow(NotFoundException);
    await expect(service.getLiveGuild('g9', allowed)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.guild.findUnique).not.toHaveBeenCalled();
  });

  it('getGuild throws NotFoundException when the guild is missing', async () => {
    prisma.guild.findUnique.mockResolvedValue(null);
    await expect(service.getGuild('g1', allowed)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('getGuildStats aggregates counts and channel stats for a managed guild', async () => {
    prisma.message.count
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(40);
    prisma.voiceState.count.mockResolvedValue(4);
    prisma.message.groupBy.mockResolvedValue([
      { channelId: 'c1', _count: { id: 9 } },
    ]);
    await expect(service.getGuildStats('g1', allowed)).resolves.toEqual({
      totalMessages: 100,
      dailyMessages: 10,
      weeklyMessages: 40,
      activeVoiceUsers: 4,
      channelStats: [{ channelId: 'c1', messageCount: 9 }],
    });
  });

  it('getLiveUsers returns cached data without hitting the database', async () => {
    redis.get.mockResolvedValue(JSON.stringify([{ id: 'cached' }]));
    await expect(service.getLiveUsers(allowed)).resolves.toEqual([
      { id: 'cached' },
    ]);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('getLiveUsers scopes the query and caches per guild set', async () => {
    redis.get.mockResolvedValue(null);
    prisma.user.findMany.mockResolvedValue([{ id: 'u' }]);
    await expect(service.getLiveUsers(allowed)).resolves.toEqual([{ id: 'u' }]);
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userGuilds: { some: { guildId: { in: allowed } } },
        }),
      }),
    );
    expect(redis.set).toHaveBeenCalledWith(
      'live:users:g1,g2',
      JSON.stringify([{ id: 'u' }]),
      30,
    );
  });

  it('getLiveGuild caches the result for 10s on a miss', async () => {
    redis.get.mockResolvedValue(null);
    prisma.guild.findUnique.mockResolvedValue({ id: 'g1' });
    const result = await service.getLiveGuild('g1', allowed);
    expect(result).toEqual({
      guild: { id: 'g1' },
      activeUsers: [],
      recentMessages: [],
    });
    expect(redis.set).toHaveBeenCalledWith(
      'live:guild:g1',
      JSON.stringify(result),
      10,
    );
  });

  it('exports a managed guild as JSON with a safe filename', async () => {
    prisma.guild.findUnique.mockResolvedValue({
      id: 'g1',
      name: { value: 'The Aslume!' },
    });
    prisma.message.count.mockResolvedValue(0);
    prisma.voiceState.count.mockResolvedValue(0);

    const out = await service.guildExport('g1', allowed, 'json');
    expect(out.contentType).toContain('application/json');
    expect(out.filename).toBe('The-Aslume-stats.json');
    const data = JSON.parse(out.body);
    expect(data.guild).toEqual({ id: 'g1', name: 'The Aslume!' });
    expect(data.topTextChannels[0]).toEqual({
      channelId: 'c1',
      name: 'general',
      count: 10,
    });
  });

  it('exports a managed guild as CSV (section,label,value) without message text', async () => {
    prisma.guild.findUnique.mockResolvedValue({
      id: 'g1',
      name: { value: 'G' },
    });
    prisma.message.count.mockResolvedValue(0);
    prisma.voiceState.count.mockResolvedValue(0);

    const out = await service.guildExport('g1', allowed, 'csv');
    expect(out.contentType).toContain('text/csv');
    expect(out.filename).toBe('G-stats.csv');
    expect(out.body.split('\n')[0]).toBe('section,label,value');
    expect(out.body).toContain('messages_per_day,2026-01-01,10');
    expect(out.body).toContain('member,bob,10');
    expect(out.body).not.toMatch(/content/i);
  });

  it('refuses to export a guild the user does not manage', async () => {
    await expect(service.guildExport('g9', allowed, 'json')).rejects.toThrow(
      NotFoundException,
    );
    expect(activity.overview).not.toHaveBeenCalled();
  });

  it('getSettings returns the profile for a managed, tracked guild', async () => {
    prisma.guild.findUnique.mockResolvedValue({ id: 'g1' });
    const settings = await service.getSettings('g1', allowed);
    expect(settings.guildId).toBe('g1');
    expect(profiles.get).toHaveBeenCalledWith('g1');
  });

  it('getSettings 404s for an unmanaged guild without reading settings', async () => {
    await expect(service.getSettings('g9', allowed)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(profiles.get).not.toHaveBeenCalled();
  });

  it('updateSettings persists the patch for a managed, tracked guild', async () => {
    prisma.guild.findUnique.mockResolvedValue({ id: 'g1' });
    await service.updateSettings('g1', allowed, {
      retentionDays: 7,
      storeContent: false,
    });
    expect(profiles.update).toHaveBeenCalledWith('g1', {
      retentionDays: 7,
      storeContent: false,
    });
  });

  it('updateSettings 404s when the guild is not tracked', async () => {
    prisma.guild.findUnique.mockResolvedValue(null);
    await expect(
      service.updateSettings('g1', allowed, { retentionDays: 7 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(profiles.update).not.toHaveBeenCalled();
  });
});
