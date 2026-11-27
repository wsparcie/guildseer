import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
  };
  const redis = { ping: jest.fn().mockResolvedValue(1) };
  const client = { isReady: jest.fn().mockReturnValue(true) };
  let controller: HealthController;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$queryRaw.mockResolvedValue([{ ok: 1 }]);
    redis.ping.mockResolvedValue(1);
    client.isReady.mockReturnValue(true);
    controller = new HealthController(
      prisma as any,
      redis as any,
      client as any,
    );
  });

  it('liveness always reports ok with dependency status', async () => {
    const result = await controller.health();
    expect(result.status).toBe('ok');
    expect(typeof result.db).toBe('number');
    expect(typeof result.redis).toBe('number');
    expect(result.discord).toBe('ready');
  });

  it('liveness stays ok when the gateway is disconnected', async () => {
    client.isReady.mockReturnValue(false);
    await expect(controller.health()).resolves.toMatchObject({
      status: 'ok',
      discord: 'disconnected',
    });
  });

  it('readiness passes when the database and Redis answer', async () => {
    await expect(controller.ready()).resolves.toMatchObject({
      status: 'ready',
    });
  });

  it('readiness fails when the database is down', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('db down'));
    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('readiness fails when Redis is down', async () => {
    redis.ping.mockRejectedValue(new Error('redis down'));
    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
