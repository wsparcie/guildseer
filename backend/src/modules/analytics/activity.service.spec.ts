import { ActivityService } from './activity.service';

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
