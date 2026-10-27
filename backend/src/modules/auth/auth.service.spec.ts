import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';

const SECRET = 'x'.repeat(40);

export function fakeConfig(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    JWT_SECRET: SECRET,
    'discord.clientId': 'client-id',
    'discord.clientSecret': 'client-secret',
    PUBLIC_URL: 'https://sogga.example/',
    ADMIN_DISCORD_IDS: '111, 222',
    ...overrides,
  };
  return { get: (key: string) => values[key] } as any;
}

describe('AuthService', () => {
  let service: AuthService;
  const user = { id: '111', username: 'kamil', avatar: null };

  beforeEach(() => {
    service = new AuthService(fakeConfig(), new JwtService({}));
  });

  afterEach(() => jest.restoreAllMocks());

  it('is configured only with every setting and a long enough secret', () => {
    expect(service.isConfigured()).toBe(true);
    for (const missing of [
      { JWT_SECRET: 'short' },
      { 'discord.clientSecret': '' },
      { PUBLIC_URL: '' },
      { ADMIN_DISCORD_IDS: ' , ' },
    ]) {
      expect(
        new AuthService(fakeConfig(missing), new JwtService({})).isConfigured(),
      ).toBe(false);
    }
  });

  it('allows only the listed Discord IDs', () => {
    expect(service.isAllowed('222')).toBe(true);
    expect(service.isAllowed('333')).toBe(false);
  });

  it('builds the authorize URL with the callback, identify scope and state', () => {
    const url = new URL(service.authorizeUrl('st4te'));
    expect(url.origin + url.pathname).toBe(
      'https://discord.com/oauth2/authorize',
    );
    expect(url.searchParams.get('redirect_uri')).toBe(
      'https://sogga.example/auth/discord/callback',
    );
    expect(url.searchParams.get('scope')).toBe('identify');
    expect(url.searchParams.get('state')).toBe('st4te');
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

  it('drops a session once the user is removed from the list', () => {
    const token = service.signSession(user);
    const later = new AuthService(
      fakeConfig({ ADMIN_DISCORD_IDS: '222' }),
      new JwtService({}),
    );
    expect(later.verifySession(token)).toBeNull();
  });

  it('marks cookies HttpOnly, SameSite=Lax and Secure over https', () => {
    const cookie = service.sessionCookie('t');
    expect(cookie).toContain('sogga_session=t');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Secure');
    expect(service.clearSessionCookie()).toContain('Max-Age=0');
  });

  it('exchanges the code and returns the Discord user', async () => {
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
      );

    await expect(service.fetchDiscordUser('code1')).resolves.toEqual({
      id: '111',
      username: 'kamil',
      avatar: 'a1',
    });
    const body = fetchMock.mock.calls[0][1]?.body as URLSearchParams;
    expect(body.get('code')).toBe('code1');
    expect(body.get('redirect_uri')).toBe(
      'https://sogga.example/auth/discord/callback',
    );
    expect(fetchMock.mock.calls[1][1]?.headers).toEqual({
      Authorization: 'Bearer at',
    });
  });

  it('fails when Discord rejects the code', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 400 }));
    await expect(service.fetchDiscordUser('bad')).rejects.toThrow(
      'token exchange failed: HTTP 400',
    );
  });
});
