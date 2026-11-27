import { WriteBufferService } from './write-buffer.service';

describe('WriteBufferService', () => {
  let service: WriteBufferService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      message: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      voiceState: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      membershipEvent: {
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    service = new WriteBufferService(prisma);
    jest.spyOn((service as any).logger, 'warn').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  it('buffers messages and writes them in one createMany', async () => {
    service.enqueueMessage({ id: 'm1' });
    service.enqueueMessage({ id: 'm2' });
    expect(service.pending).toBe(2);

    await service.flush();

    expect(prisma.message.createMany).toHaveBeenCalledWith({
      data: [{ id: 'm1' }, { id: 'm2' }],
      skipDuplicates: true,
    });
    expect(service.pending).toBe(0);
  });

  it('gives each voice state an id before flushing', async () => {
    service.enqueueVoiceState({ userId: 'u1', isActive: true });

    await service.flush();

    const arg = prisma.voiceState.createMany.mock.calls[0][0];
    expect(arg.data[0]).toMatchObject({ userId: 'u1', isActive: true });
    expect(typeof arg.data[0].id).toBe('string');
    expect(arg.skipDuplicates).toBe(true);
  });

  it('buffers membership events with an id and timestamp', async () => {
    service.enqueueMembershipEvent({
      guildId: 'g1',
      userId: 'u1',
      type: 'join',
    });

    await service.flush();

    const arg = prisma.membershipEvent.createMany.mock.calls[0][0];
    expect(arg.data[0]).toMatchObject({
      guildId: 'g1',
      userId: 'u1',
      type: 'join',
    });
    expect(typeof arg.data[0].id).toBe('string');
    expect(arg.data[0].timestamp).toBeInstanceOf(Date);
  });

  it('does nothing when the buffers are empty', async () => {
    await service.flush();
    expect(prisma.message.createMany).not.toHaveBeenCalled();
    expect(prisma.voiceState.createMany).not.toHaveBeenCalled();
    expect(prisma.membershipEvent.createMany).not.toHaveBeenCalled();
  });

  it('drops the oldest rows when a buffer is full (backpressure)', async () => {
    for (let i = 0; i < 5001; i++) service.enqueueMessage({ id: `m${i}` });

    expect(service.pending).toBe(5000);
    await service.flush();

    const data = prisma.message.createMany.mock.calls[0][0].data;
    expect(data).toHaveLength(5000);
    expect(data[0].id).toBe('m1'); // m0 was dropped
  });

  it('re-queues the batch when the write fails, then succeeds on retry', async () => {
    prisma.message.createMany.mockRejectedValueOnce(new Error('db down'));
    service.enqueueMessage({ id: 'm1' });

    await service.flush();
    expect(service.pending).toBe(1);

    await service.flush();
    expect(prisma.message.createMany).toHaveBeenCalledTimes(2);
    expect(service.pending).toBe(0);
  });
});
