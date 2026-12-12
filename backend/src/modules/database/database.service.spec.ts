import { DatabaseService } from './database.service';

describe('DatabaseService change detection', () => {
  let service: DatabaseService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        upsert: jest.fn().mockImplementation(({ create }) => create),
      },
      userLog: { create: jest.fn().mockResolvedValue({}) },
      guild: { findUnique: jest.fn(), upsert: jest.fn() },
      guildLog: { create: jest.fn().mockResolvedValue({}) },
      userGuild: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      userGuildLog: { create: jest.fn().mockResolvedValue({}) },
    };
    service = new DatabaseService(prisma);
  });

  it('reports only the fields that changed and ignores updatedAt', () => {
    const changes = (service as any).detectChanges(
      { id: 'u1', username: 'old', tag: 'a', updatedAt: new Date(0) },
      { id: 'u1', username: 'new', tag: 'a', updatedAt: new Date(1) },
    );
    expect(changes).toEqual([
      { field: 'username', oldValue: 'old', newValue: 'new' },
    ]);
  });

  it('treats a new value of null as a change', () => {
    const changes = (service as any).detectChanges(
      { customStatus: { active: true, text: 'hi' } },
      { customStatus: null },
    );
    expect(changes).toHaveLength(1);
    expect(changes[0].field).toBe('customStatus');
    expect(changes[0].newValue).toBe('null');
  });

  it('writes a user log row when a username changes on upsert', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      username: 'old',
      tag: 'a',
      avatar: null,
      status: { value: 'online' },
      customStatus: null,
      activities: [],
    });

    await service.upsertUser({
      id: 'u1',
      username: 'new',
      tag: 'a',
      status: { value: 'online' },
      activities: [],
    });

    expect(prisma.userLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        field: 'username',
        oldValue: 'old',
        newValue: 'new',
      },
    });
  });

  it('writes no log when nothing changed', async () => {
    const same = {
      id: 'u1',
      username: 'same',
      tag: 'a',
      status: { value: 'online' },
      activities: [],
    };
    prisma.user.findUnique.mockResolvedValue({
      ...same,
      avatar: null,
      customStatus: null,
    });

    await service.upsertUser(same);

    expect(prisma.userLog.create).not.toHaveBeenCalled();
  });
});

describe('DatabaseService deletion semantics', () => {
  const del = (count = 0) => jest.fn().mockResolvedValue({ count });

  const buildPrisma = (remaining: number) => {
    const prisma: any = {
      $transaction: jest
        .fn()
        .mockImplementation((ops: Promise<unknown>[]) => Promise.all(ops)),
      $executeRawUnsafe: jest.fn().mockResolvedValue(1),
      message: { deleteMany: del() },
      voiceState: { deleteMany: del() },
      membershipEvent: { deleteMany: del() },
      userGuildLog: { deleteMany: del() },
      guildLog: { deleteMany: del() },
      guildNote: { deleteMany: del() },
      userNote: { deleteMany: del() },
      aiMessage: { deleteMany: del() },
      guildProfile: { deleteMany: del() },
      userGuild: {
        deleteMany: del(),
        count: jest.fn().mockResolvedValue(remaining),
      },
      guild: { delete: jest.fn().mockResolvedValue({}) },
      user: { delete: jest.fn().mockResolvedValue({}) },
      userLog: { deleteMany: jest.fn().mockResolvedValue({ count: 4 }) },
    };
    return prisma;
  };

  it('deletes guild-scoped membership events when deleting a guild', async () => {
    const prisma = buildPrisma(0);
    const service = new DatabaseService(prisma);
    await service.deleteGuildData('g1');
    expect(prisma.membershipEvent.deleteMany).toHaveBeenCalledWith({
      where: { guildId: 'g1' },
    });
    // Best-effort purge of the long-term aggregate.
    expect(prisma.$executeRawUnsafe).toHaveBeenCalled();
  });

  it('deletes the global user log on /forget-me even from another guild', async () => {
    const prisma = buildPrisma(1); // still a member elsewhere
    const service = new DatabaseService(prisma);
    const result = await service.forgetUser('g1', 'u1');
    expect(prisma.userLog.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
    });
    expect(prisma.user.delete).not.toHaveBeenCalled();
    expect(result.userDeleted).toBe(false);
  });
});
