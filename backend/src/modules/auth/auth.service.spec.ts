import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let jwt: { sign: jest.Mock };
  let db: { upsertUser: jest.Mock; prisma: any };

  beforeEach(() => {
    jwt = { sign: jest.fn().mockReturnValue('signed-token') };
    db = {
      upsertUser: jest.fn().mockImplementation(async (u) => u),
      prisma: { user: { findUnique: jest.fn() } },
    };
    service = new AuthService(jwt as any, db as any);
  });

  it('validateDiscordUser upserts a user built from the profile', async () => {
    const user = await service.validateDiscordUser({
      id: '1',
      username: 'bob',
      discriminator: '0001',
      avatar: 'abc',
    });
    expect(user.tag).toBe('bob#0001');
    expect(user.avatar.url).toBe(
      'https://cdn.discordapp.com/avatars/1/abc.png',
    );
    expect(user.status.value).toBe('offline');
  });

  it('validateDiscordUser stores null avatar when profile has none', async () => {
    const user = await service.validateDiscordUser({
      id: '1',
      username: 'bob',
      discriminator: '0',
    });
    expect(user.avatar).toBeNull();
  });

  it('login signs a JWT and returns public user fields', async () => {
    const result = await service.login({
      id: '1',
      username: 'bob',
      tag: 'bob#1',
      avatar: null,
      secret: 'x',
    });
    expect(jwt.sign).toHaveBeenCalledWith({
      sub: '1',
      username: 'bob',
      tag: 'bob#1',
    });
    expect(result).toEqual({
      access_token: 'signed-token',
      user: { id: '1', username: 'bob', tag: 'bob#1', avatar: null },
    });
  });

  it('validateJwtPayload returns the user when found', async () => {
    db.prisma.user.findUnique.mockResolvedValue({ id: '1' });
    await expect(service.validateJwtPayload({ sub: '1' })).resolves.toEqual({
      id: '1',
    });
  });

  it('validateJwtPayload throws Unauthorized when user is missing', async () => {
    db.prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.validateJwtPayload({ sub: '9' })).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
