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

  it('deletes messages per guild retention and 30 days for the rest', async () => {
    prisma.guildProfile.findMany.mockResolvedValue([
      { guildId: 'short', retentionDays: 7 },
      { guildId: 'long', retentionDays: 60 },
      { guildId: 'clamped-low', retentionDays: 0 }, // -> 1 day
      { guildId: 'clamped-high', retentionDays: 9999 }, // -> 365 days
    ]);
    prisma.message.deleteMany.mockResolvedValue({ count: 5 });

    await service.cleanupOldData();

    expect(prisma.message.deleteMany).toHaveBeenCalledWith({
      where: { guildId: { in: ['short'] }, timestamp: { lt: cutoff(7) } },
    });
    expect(prisma.message.deleteMany).toHaveBeenCalledWith({
      where: { guildId: { in: ['long'] }, timestamp: { lt: cutoff(60) } },
    });
    expect(prisma.message.deleteMany).toHaveBeenCalledWith({
      where: {
        guildId: { in: ['clamped-low'] },
        timestamp: { lt: cutoff(RETENTION_DAYS.messageMin) },
      },
    });
    expect(prisma.message.deleteMany).toHaveBeenCalledWith({
      where: {
        guildId: { in: ['clamped-high'] },
        timestamp: { lt: cutoff(RETENTION_DAYS.messageMax) },
      },
    });

    expect(prisma.message.deleteMany).toHaveBeenCalledWith({
      where: {
        guildId: { notIn: ['short', 'long', 'clamped-low', 'clamped-high'] },
        timestamp: { lt: cutoff(RETENTION_DAYS.messageDefault) },
      },
    });

    const logSpy = (service as any).logger.log;
    expect(logSpy).toHaveBeenCalledTimes(1);
    const logMessage = logSpy.mock.calls[0][0];
    expect(logMessage).toContain('Messages: 25');
    expect(logMessage).toContain('Voice States: 0');
    expect(logMessage).toContain('AI messages: 0');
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

  it('clears stored text of guilds that did not opt in', async () => {
    prisma.message.updateMany.mockResolvedValue({ count: 3 });
    await service.cleanupOldData();
    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: { content: { not: '' }, guildId: { notIn: [] } },
      data: { content: '' },
    });
    expect((service as any).logger.log.mock.calls[0][0]).toContain(
      'Message texts cleared: 3',
    );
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
