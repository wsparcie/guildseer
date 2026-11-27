import { ActivityService, localDay } from './activity.service';

describe('ActivityService.dailyLongTerm', () => {
  let service: ActivityService;
  let prisma: { $queryRaw: jest.Mock };

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn() };
    service = new ActivityService(prisma as any);
  });

  it('reads daily counts from the continuous aggregate', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { day: '2025-01-01', count: 3 },
      { day: '2025-01-02', count: 4 },
    ]);

    await expect(service.dailyLongTerm('g1', 90)).resolves.toEqual([
      { day: '2025-01-01', count: 3 },
      { day: '2025-01-02', count: 4 },
    ]);
  });

  it('falls back to the raw daily query when the aggregate is unavailable', async () => {
    prisma.$queryRaw
      .mockRejectedValueOnce(new Error('relation does not exist'))
      .mockResolvedValueOnce([{ day: '2026-01-01', count: 1 }]);

    const result = await service.dailyLongTerm('g1', 400); // clamped to 365, fallback clamps to 30
    expect(result).toHaveLength(30);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
  });
});

describe('ActivityService.memberTrend', () => {
  let service: ActivityService;
  let prisma: { $queryRaw: jest.Mock };

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn() };
    service = new ActivityService(prisma as any);
  });

  afterEach(() => jest.useRealTimers());

  it('fills every day and maps joins/leaves from the events table', async () => {
    const now = new Date('2026-01-10T12:00:00Z');
    jest.useFakeTimers().setSystemTime(now);
    const today = localDay(now);
    prisma.$queryRaw.mockResolvedValue([{ day: today, joins: 2, leaves: 1 }]);

    const trend = await service.memberTrend('g1', 3);

    expect(trend).toHaveLength(3);
    expect(trend[2]).toEqual({ day: today, joins: 2, leaves: 1 });
    expect(trend[0]).toEqual({ day: expect.any(String), joins: 0, leaves: 0 });
  });

  it('returns zeros when the events table is missing', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('relation does not exist'));
    const trend = await service.memberTrend('g1', 2);
    expect(trend).toEqual([
      { day: expect.any(String), joins: 0, leaves: 0 },
      { day: expect.any(String), joins: 0, leaves: 0 },
    ]);
  });
});

describe('ActivityService.heatmap', () => {
  it('builds a filled 7x24 matrix from weekday/hour counts', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        { wd: 0, hr: 9, count: 5 },
        { wd: 6, hr: 23, count: 2 },
      ]),
    };
    const service = new ActivityService(prisma as any);

    const matrix = await service.heatmap('g1', 14);

    expect(matrix).toHaveLength(7);
    expect(matrix[0]).toHaveLength(24);
    expect(matrix[0][9]).toBe(5);
    expect(matrix[6][23]).toBe(2);
    expect(matrix[3][3]).toBe(0);
  });
});
