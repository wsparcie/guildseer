import { NotFoundException } from '@nestjs/common';
import { ApiService } from './api.service';

describe('ApiService', () => {
  let service: ApiService;
  let prisma: any;
  let redis: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: { findMany: jest.fn(), findUnique: jest.fn() },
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

  it('getUsers applies the limit and orders by updatedAt desc', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: '1' }]);
    await expect(service.getUsers(5)).resolves.toEqual([{ id: '1' }]);
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 5, orderBy: { updatedAt: 'desc' } }),
    );
  });

  it('getGuilds applies the limit', async () => {
    prisma.guild.findMany.mockResolvedValue([]);
    await service.getGuilds(7);
    expect(prisma.guild.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 7 }),
    );
  });

  it('getUser merges message and voice counts into stats', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', username: 'bob' });
    prisma.message.count.mockResolvedValue(12);
    prisma.voiceState.count.mockResolvedValue(3);
    const result = await service.getUser('u1');
    expect(result).toEqual({
      id: 'u1',
      username: 'bob',
      stats: { messageCount: 12, voiceTime: 3 },
    });
  });

  it('getUser throws NotFoundException when user is missing', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.getUser('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('getUserActivity returns messages, voice states and logs since N days', async () => {
    prisma.message.findMany.mockResolvedValue([{ id: 'm' }]);
    const result = await service.getUserActivity('u1', 2);
    expect(result).toEqual({
      messages: [{ id: 'm' }],
      voiceStates: [],
      logs: [],
    });
    const since = prisma.message.findMany.mock.calls[0][0].where.timestamp.gte;
    const expected = Date.now() - 2 * 24 * 60 * 60 * 1000;
    expect(Math.abs(since.getTime() - expected)).toBeLessThan(
      2 * 60 * 60 * 1000,
    );
  });

  it('getGuildStats aggregates counts and channel stats', async () => {
    prisma.message.count
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(40);
    prisma.voiceState.count.mockResolvedValue(4);
    prisma.message.groupBy.mockResolvedValue([
      { channelId: 'c1', _count: { id: 9 } },
    ]);
    await expect(service.getGuildStats('g1')).resolves.toEqual({
      totalMessages: 100,
      dailyMessages: 10,
      weeklyMessages: 40,
      activeVoiceUsers: 4,
      channelStats: [{ channelId: 'c1', messageCount: 9 }],
    });
  });

  it('getGuild throws NotFoundException when guild is missing', async () => {
    prisma.guild.findUnique.mockResolvedValue(null);
    await expect(service.getGuild('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('getLiveUsers returns cached data without hitting the database', async () => {
    redis.get.mockResolvedValue(JSON.stringify([{ id: 'cached' }]));
    await expect(service.getLiveUsers()).resolves.toEqual([{ id: 'cached' }]);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('getLiveUsers queries the database and caches for 30s on a miss', async () => {
    redis.get.mockResolvedValue(null);
    prisma.user.findMany.mockResolvedValue([{ id: 'u' }]);
    await expect(service.getLiveUsers()).resolves.toEqual([{ id: 'u' }]);
    expect(redis.set).toHaveBeenCalledWith(
      'live:users',
      JSON.stringify([{ id: 'u' }]),
      30,
    );
  });

  it('getLiveGuild caches the result for 10s on a miss', async () => {
    redis.get.mockResolvedValue(null);
    prisma.guild.findUnique.mockResolvedValue({ id: 'g1' });
    const result = await service.getLiveGuild('g1');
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
