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
    // The existing null-handling stores JSON "null" as the new value.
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
