import { PrivacyService } from './privacy.service';

describe('PrivacyService', () => {
  let service: PrivacyService;
  let prisma: any;
  let redis: { subscribe: jest.Mock; publish: jest.Mock };
  let db: { prisma: any; forgetUser: jest.Mock; deleteGuildData: jest.Mock };

  beforeEach(() => {
    prisma = {
      privacyOptOut: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    redis = {
      subscribe: jest.fn().mockResolvedValue(undefined),
      publish: jest.fn().mockResolvedValue(undefined),
    };
    db = {
      prisma,
      forgetUser: jest.fn().mockResolvedValue({
        messages: 3,
        voiceStates: 1,
        memberships: 1,
        changeLogs: 2,
        notes: 0,
        aiMessages: 4,
        userDeleted: false,
      }),
      deleteGuildData: jest.fn().mockResolvedValue(undefined),
    };
    service = new PrivacyService(db as any, redis as any);
  });

  it('loads the opt-outs from the database on startup', async () => {
    prisma.privacyOptOut.findMany.mockResolvedValue([
      { guildId: 'g1', userId: 'u1' },
      { guildId: 'g2', userId: 'u2' },
    ]);
    await service.onModuleInit();
    expect(service.isOptedOut('g1', 'u1')).toBe(true);
    expect(service.isOptedOut('g1', 'u3')).toBe(false);
  });

  it('forgetMe deletes the data and remembers the opt-out', async () => {
    const counts = await service.forgetMe('g1', 'u1');
    expect(db.forgetUser).toHaveBeenCalledWith('g1', 'u1');
    expect(prisma.privacyOptOut.upsert).toHaveBeenCalledWith({
      where: { userId_guildId: { userId: 'u1', guildId: 'g1' } },
      update: {},
      create: { userId: 'u1', guildId: 'g1' },
    });
    expect(service.isOptedOut('g1', 'u1')).toBe(true);
    expect(counts.messages).toBe(3);
  });

  it('deleteGuild removes the data and its opt-outs', async () => {
    prisma.privacyOptOut.findMany.mockResolvedValue([
      { guildId: 'g1', userId: 'u1' },
    ]);
    await service.onModuleInit();
    await service.deleteGuild('g1');
    expect(db.deleteGuildData).toHaveBeenCalledWith('g1');
    expect(prisma.privacyOptOut.deleteMany).toHaveBeenCalledWith({
      where: { guildId: 'g1' },
    });
    expect(service.isOptedOut('g1', 'u1')).toBe(false);
  });
});
