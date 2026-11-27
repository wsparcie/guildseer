import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';

const SECRET = 'x'.repeat(40);

export function fakeConfig(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    JWT_SECRET: SECRET,
    'discord.clientId': 'client-id',
    'discord.clientSecret': 'client-secret',
    PUBLIC_URL: 'https://sogga.example/',
    ...overrides,
  };
  return { get: (key: string) => values[key] } as any;
}

export function fakeRedis() {
  return {
    get: jest.fn().mockResolvedValue(null),
    incr: jest.fn(),
    incrNoExpiry: jest.fn().mockResolvedValue(1),
  };
}

describe('AuthService', () => {
  let service: AuthService;
  let redis: ReturnType<typeof fakeRedis>;
  const user = {
    id: '111',
    username: 'kamil',
    avatar: null,
    guilds: ['g1', 'g2'],
    adminGuilds: ['g1'],
  };

  const build = (config = fakeConfig(), store = fakeRedis()) =>
    new AuthService(config, new JwtService({}), store as any);

  beforeEach(() => {
    redis = fakeRedis();
    service = build(fakeConfig(), redis);
  });

  afterEach(() => jest.restoreAllMocks());

  it('is configured with a long secret, client and public URL (no allowlist)', () => {
    expect(service.isConfigured()).toBe(true);
    for (const missing of [
      { JWT_SECRET: 'short' },
      { 'discord.clientSecret': '' },
      { 'discord.clientId': '' },
      { PUBLIC_URL: '' },
    ]) {
      expect(build(fakeConfig(missing)).isConfigured()).toBe(false);
    }
  });

  it('builds the authorize URL with the callback, identify+guilds scope and state', () => {
    const url = new URL(service.authorizeUrl('st4te'));
    expect(url.origin + url.pathname).toBe(
      'https://discord.com/oauth2/authorize',
    );
    expect(url.searchParams.get('redirect_uri')).toBe(
      'https://sogga.example/auth/discord/callback',
    );
    expect(url.searchParams.get('scope')).toBe('identify guilds');
    expect(url.searchParams.get('state')).toBe('st4te');
  });

  it('keeps only the guilds the user owns or can Manage Server', () => {
    expect(
      service.managedGuildIds([
        { id: 'owned', owner: true, permissions: '0' },
        { id: 'managed', owner: false, permissions: '32' }, // MANAGE_GUILD
        { id: 'admin', owner: false, permissions: '8' }, // ADMINISTRATOR
        { id: 'plain', owner: false, permissions: '1024' },
        { id: 'mod', owner: false, permissions: '2' }, // KICK_MEMBERS
        { id: 'broken', owner: false, permissions: 'not-a-number' },
      ]),
    ).toEqual(['owned', 'managed', 'admin']);
    // Moderators can read their guild in the dashboard, but not administer it.
    const guilds = [
      { id: 'owned', owner: true, permissions: '0' },
      { id: 'plain', owner: false, permissions: '1024' },
      { id: 'mod', owner: false, permissions: '2' },
    ];
    expect(service.readableGuildIds(guilds)).toEqual(['owned', 'mod']);
    expect(service.managedGuildIds(guilds)).toEqual(['owned']);
  });

  it('compares states exactly', () => {
    const state = service.newState();
    expect(service.stateMatches(state, state)).toBe(true);
    expect(service.stateMatches(state, state + 'x')).toBe(false);
    expect(service.stateMatches(undefined, state)).toBe(false);
  });

  it('round-trips a session and rejects tampered or foreign tokens', () => {
    const token = service.signSession(user);
    expect(service.verifySession(token)).toEqual(user);
    expect(service.verifySession(token.slice(0, -2) + 'xx')).toBeNull();
    const foreign = new JwtService({}).sign(
      { sub: '111' },
      { secret: 'y'.repeat(40) },
    );
    expect(service.verifySession(foreign)).toBeNull();
    expect(service.verifySession(undefined)).toBeNull();
  });

  it('authorize accepts a session whose epoch matches the current one', async () => {
    redis.get.mockResolvedValue('0');
    const token = service.signSession(user, 0);
    await expect(service.authorize(token)).resolves.toEqual(user);
  });

  it('authorize rejects a session issued before logout-everywhere', async () => {
    // Signed at epoch 0, but the current epoch is 1 after logout-everywhere.
    const token = service.signSession(user, 0);
    redis.get.mockResolvedValue('1');
    await expect(service.authorize(token)).resolves.toBeNull();
  });

  it('authorize falls back to the signature check when Redis is down', async () => {
    redis.get.mockRejectedValue(new Error('redis down'));
    const token = service.signSession(user, 5);
    await expect(service.authorize(token)).resolves.toEqual(user);
  });

  it('logoutEverywhere bumps the persistent session epoch', async () => {
    await service.logoutEverywhere('111');
    expect(redis.incrNoExpiry).toHaveBeenCalledWith('sess:epoch:111');
  });

  it('marks cookies HttpOnly, SameSite=Lax and Secure over https', () => {
    const cookie = service.sessionCookie('t');
    expect(cookie).toContain('sogga_session=t');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Secure');
    expect(service.clearSessionCookie()).toContain('Max-Age=0');
  });

  it('login exchanges the code, reads the identity and scopes to managed guilds', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'at' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: '111', username: 'kamil', avatar: 'a1' }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            { id: 'g1', owner: true, permissions: '0' },
            { id: 'g2', owner: false, permissions: '32' },
            { id: 'g3', owner: false, permissions: '0' },
          ]),
          { status: 200 },
        ),
      );

    await expect(service.login('code1')).resolves.toEqual({
      id: '111',
      username: 'kamil',
      avatar: 'a1',
      guilds: ['g1', 'g2'],
      adminGuilds: ['g1', 'g2'],
    });
    const body = fetchMock.mock.calls[0][1]?.body as URLSearchParams;
    expect(body.get('code')).toBe('code1');
    expect(body.get('redirect_uri')).toBe(
      'https://sogga.example/auth/discord/callback',
    );
    expect(fetchMock.mock.calls[1][1]?.headers).toEqual({
      Authorization: 'Bearer at',
    });
    expect(fetchMock.mock.calls[2][1]?.headers).toEqual({
      Authorization: 'Bearer at',
    });
  });

  it('fails when Discord rejects the code', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 400 }));
    await expect(service.login('bad')).rejects.toThrow(
      'token exchange failed: HTTP 400',
    );
  });
});
