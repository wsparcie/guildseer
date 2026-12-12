import { Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { fakeConfig, fakeRedis } from './auth.service.spec';
import { SessionGuard } from './session.guard';

function fakeReply() {
  const reply: any = { statusCode: 0, headers: {} as Record<string, unknown> };
  reply.status = jest.fn((code: number) => ((reply.statusCode = code), reply));
  reply.header = jest.fn((name: string, value: unknown) => {
    reply.headers[name] = value;
    return reply;
  });
  reply.send = jest.fn(() => reply);
  return reply;
}

describe('AuthController', () => {
  let auth: AuthService;
  let controller: AuthController;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    auth = new AuthService(
      fakeConfig(),
      new JwtService({}),
      fakeRedis() as any,
    );
    controller = new AuthController(auth);
  });

  afterEach(() => jest.restoreAllMocks());

  const withState = (state: string) => ({
    headers: { cookie: `guildseer_oauth_state=${state}` },
  });

  it('login sets the state cookie and redirects to Discord', () => {
    const reply = fakeReply();
    controller.login(reply);
    expect(reply.statusCode).toBe(302);
    const state = new URL(reply.headers.Location).searchParams.get('state');
    expect(reply.headers['Set-Cookie']).toContain(
      `guildseer_oauth_state=${state}`,
    );
  });

  it('login answers 503 when the dashboard is not configured', () => {
    controller = new AuthController(
      new AuthService(
        fakeConfig({ JWT_SECRET: '' }),
        new JwtService({}),
        fakeRedis() as any,
      ),
    );
    const reply = fakeReply();
    controller.login(reply);
    expect(reply.statusCode).toBe(503);
  });

  it('callback rejects a missing or wrong state without calling Discord', async () => {
    const login = jest.spyOn(auth, 'login');
    const reply = fakeReply();
    await controller.callback(withState('a') as any, reply, 'code', 'b');
    expect(reply.headers.Location).toBe(
      'https://guildseer.example/login?error=state',
    );
    expect(login).not.toHaveBeenCalled();
  });

  it('callback signs in and scopes the session to the managed guilds', async () => {
    jest.spyOn(auth, 'login').mockResolvedValue({
      id: '111',
      username: 'kamil',
      avatar: null,
      guilds: ['g1', 'g2'],
      adminGuilds: ['g1', 'g2'],
    });
    const reply = fakeReply();
    await controller.callback(withState('s') as any, reply, 'code', 's');
    expect(reply.headers.Location).toBe('https://guildseer.example/dashboard');
    const session = (reply.headers['Set-Cookie'] as string[]).find((c) =>
      c.startsWith('guildseer_session='),
    );
    const token = decodeURIComponent(session!.split(';')[0].split('=')[1]);
    expect(auth.verifySession(token)).toEqual({
      id: '111',
      username: 'kamil',
      avatar: null,
      guilds: ['g1', 'g2'],
      adminGuilds: ['g1', 'g2'],
    });
  });

  it('callback reports a failed code exchange', async () => {
    jest
      .spyOn(auth, 'login')
      .mockRejectedValue(new Error('token exchange failed: HTTP 400'));
    const reply = fakeReply();
    await controller.callback(withState('s') as any, reply, 'code', 's');
    expect(reply.headers.Location).toBe(
      'https://guildseer.example/login?error=failed',
    );
  });

  it('logout-all bumps the epoch and clears the cookie', async () => {
    const spy = jest
      .spyOn(auth, 'logoutEverywhere')
      .mockResolvedValue(undefined);
    const reply = fakeReply();
    await controller.logoutAll(
      {
        user: {
          id: '111',
          username: 'k',
          avatar: null,
          guilds: [],
          adminGuilds: [],
        },
      } as any,
      reply,
    );
    expect(spy).toHaveBeenCalledWith('111');
    expect(reply.statusCode).toBe(204);
    expect(String(reply.headers['Set-Cookie'])).toContain('Max-Age=0');
  });
});

describe('SessionGuard', () => {
  const auth = new AuthService(
    fakeConfig(),
    new JwtService({}),
    fakeRedis() as any,
  );
  const guard = new SessionGuard(auth);
  const context = (cookie?: string) => {
    const request: any = { headers: { cookie } };
    return {
      request,
      ctx: { switchToHttp: () => ({ getRequest: () => request }) } as any,
    };
  };

  it('accepts a valid session and sets request.user', async () => {
    const token = auth.signSession({
      id: '222',
      username: 'b',
      avatar: null,
      guilds: [],
      adminGuilds: [],
    });
    const { request, ctx } = context(`other=1; guildseer_session=${token}`);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.user.id).toBe('222');
  });

  it('rejects requests without a valid session', async () => {
    await expect(guard.canActivate(context().ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(context('guildseer_session=garbage').ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
