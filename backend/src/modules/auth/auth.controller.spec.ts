import { Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { fakeConfig } from './auth.service.spec';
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
    auth = new AuthService(fakeConfig(), new JwtService({}));
    controller = new AuthController(auth);
  });

  afterEach(() => jest.restoreAllMocks());

  const withState = (state: string) => ({
    headers: { cookie: `sogga_oauth_state=${state}` },
  });

  it('login sets the state cookie and redirects to Discord', () => {
    const reply = fakeReply();
    controller.login(reply);
    expect(reply.statusCode).toBe(302);
    const state = new URL(reply.headers.Location).searchParams.get('state');
    expect(reply.headers['Set-Cookie']).toContain(`sogga_oauth_state=${state}`);
  });

  it('login answers 503 when the dashboard is not configured', () => {
    controller = new AuthController(
      new AuthService(fakeConfig({ JWT_SECRET: '' }), new JwtService({})),
    );
    const reply = fakeReply();
    controller.login(reply);
    expect(reply.statusCode).toBe(503);
  });

  it('callback rejects a missing or wrong state without calling Discord', async () => {
    const fetchUser = jest.spyOn(auth, 'fetchDiscordUser');
    const reply = fakeReply();
    await controller.callback(withState('a') as any, reply, 'code', 'b');
    expect(reply.headers.Location).toBe(
      'https://sogga.example/login?error=state',
    );
    expect(fetchUser).not.toHaveBeenCalled();
  });

  it('callback refuses accounts that are not on the list', async () => {
    jest
      .spyOn(auth, 'fetchDiscordUser')
      .mockResolvedValue({ id: '999', username: 'eve', avatar: null });
    const reply = fakeReply();
    await controller.callback(withState('s') as any, reply, 'code', 's');
    expect(reply.headers.Location).toBe(
      'https://sogga.example/login?error=forbidden',
    );
    expect(String(reply.headers['Set-Cookie'])).not.toContain('sogga_session=');
  });

  it('callback signs in an allowed account', async () => {
    jest
      .spyOn(auth, 'fetchDiscordUser')
      .mockResolvedValue({ id: '111', username: 'kamil', avatar: null });
    const reply = fakeReply();
    await controller.callback(withState('s') as any, reply, 'code', 's');
    expect(reply.headers.Location).toBe('https://sogga.example/');
    const session = (reply.headers['Set-Cookie'] as string[]).find((c) =>
      c.startsWith('sogga_session='),
    );
    const token = decodeURIComponent(session!.split(';')[0].split('=')[1]);
    expect(auth.verifySession(token)?.id).toBe('111');
  });

  it('callback reports a failed code exchange', async () => {
    jest
      .spyOn(auth, 'fetchDiscordUser')
      .mockRejectedValue(new Error('token exchange failed: HTTP 400'));
    const reply = fakeReply();
    await controller.callback(withState('s') as any, reply, 'code', 's');
    expect(reply.headers.Location).toBe(
      'https://sogga.example/login?error=failed',
    );
  });
});

describe('SessionGuard', () => {
  const auth = new AuthService(fakeConfig(), new JwtService({}));
  const guard = new SessionGuard(auth);
  const context = (cookie?: string) => {
    const request: any = { headers: { cookie } };
    return {
      request,
      ctx: { switchToHttp: () => ({ getRequest: () => request }) } as any,
    };
  };

  it('accepts a valid session and sets request.user', () => {
    const token = auth.signSession({ id: '222', username: 'b', avatar: null });
    const { request, ctx } = context(`other=1; sogga_session=${token}`);
    expect(guard.canActivate(ctx)).toBe(true);
    expect(request.user.id).toBe('222');
  });

  it('rejects requests without a valid session', () => {
    expect(() => guard.canActivate(context().ctx)).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      guard.canActivate(context('sogga_session=garbage').ctx),
    ).toThrow(UnauthorizedException);
  });
});
