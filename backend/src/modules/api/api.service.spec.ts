import { NotFoundException } from '@nestjs/common';
import { ApiService } from './api.service';

describe('ApiService', () => {
  let service: ApiService;
  let prisma: any;
  let redis: { get: jest.Mock; set: jest.Mock };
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
      userGuild: { findMany: jest.fn() },
    };
    redis = { get: jest.fn(), set: jest.fn() };
    service = new ApiService({ prisma } as any, redis as any);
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
    // Stats are scoped too.
    expect(prisma.message.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', guildId: { in: allowed } },
      }),
    );
  });

  it('getUser returns 404 for a user outside the managed guilds', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(service.getUser('u2', allowed)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('getUserActivity scopes messages and voice to the managed guilds', async () => {
    prisma.message.findMany.mockResolvedValue([{ id: 'm' }]);
    const result = await service.getUserActivity('u1', 2, allowed);
    expect(result).toEqual({
      messages: [{ id: 'm' }],
      voiceStates: [],
      logs: [],
    });
    expect(prisma.message.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ guildId: { in: allowed } }),
      }),
    );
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
});
