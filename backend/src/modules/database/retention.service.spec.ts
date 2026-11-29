import { RetentionService, RETENTION_DAYS } from './retention.service';

const DAY = 24 * 60 * 60 * 1000;

describe('RetentionService', () => {
  let service: RetentionService;
  let prisma: any;
  const NOW = new Date('2026-01-01T02:00:00.000Z');

  const cutoff = (days: number) => new Date(NOW.getTime() - days * DAY);

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
    prisma = {
      guildProfile: { findMany: jest.fn().mockResolvedValue([]) },
      message: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      voiceState: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      userLog: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      guildLog: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      userGuildLog: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      aiMessage: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      membershipEvent: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new RetentionService(prisma);
    jest.spyOn((service as any).logger, 'log').mockImplementation();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('clears stored text per guild retention and everywhere else', async () => {
    prisma.guildProfile.findMany.mockResolvedValue([
      { guildId: 'short', retentionDays: 3 },
      { guildId: 'clamped-low', retentionDays: 0 },
      { guildId: 'clamped-high', retentionDays: 9999 },
    ]);
    prisma.message.updateMany.mockResolvedValue({ count: 2 });
    prisma.message.deleteMany.mockResolvedValue({ count: 5 });

    await service.cleanupOldData();

    expect(prisma.guildProfile.findMany).toHaveBeenCalledWith({
      where: { storeContent: true },
      select: { guildId: true, retentionDays: true },
    });
    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: {
        guildId: { in: ['short'] },
        timestamp: { lt: cutoff(3) },
        content: { not: '' },
      },
      data: { content: '' },
    });
    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: {
        guildId: { in: ['clamped-low'] },
        timestamp: { lt: cutoff(RETENTION_DAYS.contentMin) },
        content: { not: '' },
      },
      data: { content: '' },
    });
    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: {
        guildId: { in: ['clamped-high'] },
        timestamp: { lt: cutoff(RETENTION_DAYS.contentMax) },
        content: { not: '' },
      },
      data: { content: '' },
    });
    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: {
        guildId: { notIn: ['short', 'clamped-low', 'clamped-high'] },
        content: { not: '' },
      },
      data: { content: '' },
    });
    expect(prisma.message.deleteMany).toHaveBeenCalledWith({
      where: { timestamp: { lt: cutoff(RETENTION_DAYS.message) } },
    });

    const logMessage = (service as any).logger.log.mock.calls[0][0];
    expect(logMessage).toContain('Messages: 5');
    expect(logMessage).toContain('Message texts cleared: 8');
    expect(logMessage).toContain('Voice States: 0');
  });

  it('deletes voice after 7 days, change logs after 14 and AI memory after 30', async () => {
    await service.cleanupOldData();

    expect(prisma.voiceState.deleteMany).toHaveBeenCalledWith({
      where: { timestamp: { lt: cutoff(RETENTION_DAYS.voice) } },
    });
    for (const model of ['userLog', 'guildLog', 'userGuildLog'] as const) {
      expect(prisma[model].deleteMany).toHaveBeenCalledWith({
        where: { timestamp: { lt: cutoff(RETENTION_DAYS.logs) } },
      });
    }
    expect(prisma.aiMessage.deleteMany).toHaveBeenCalledWith({
      where: { createdAt: { lt: cutoff(RETENTION_DAYS.aiMessage) } },
    });
    expect(prisma.membershipEvent.deleteMany).toHaveBeenCalledWith({
      where: { timestamp: { lt: cutoff(RETENTION_DAYS.membership) } },
    });
  });

  it('reports inactive users without archiving them', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: '1' }, { id: '2' }]);

    await service.reportInactiveUsers();

    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: {
        updatedAt: {
          lt: new Date(NOW.getTime() - RETENTION_DAYS.inactiveUser * DAY),
        },
      },
      select: { id: true },
    });
    expect((service as any).logger.log).toHaveBeenCalledWith(
      'Found 2 inactive users (report only)',
    );
  });
});
