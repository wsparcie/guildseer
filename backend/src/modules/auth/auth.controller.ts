import {
  Controller,
  Get,
  Logger,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AuthService, STATE_COOKIE, type SessionUser } from './auth.service';
import { readCookie } from './cookies';
import { SessionGuard } from './session.guard';

@ApiExcludeController()
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private auth: AuthService) {}

  /** Starts the Discord login: sets the `state` cookie and redirects to Discord. */
  @Get('discord')
  login(@Res() reply: FastifyReply) {
    if (!this.auth.isConfigured()) {
      return reply
        .status(503)
        .send({ message: 'Dashboard login is not configured' });
    }
    const state = this.auth.newState();
    return reply
      .status(302)
      .header('Set-Cookie', this.auth.stateCookie(state))
      .header('Location', this.auth.authorizeUrl(state))
      .send();
  }

  @Get('discord/callback')
  async callback(
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
    @Query('code') code?: string,
    @Query('state') state?: string,
  ) {
    if (!this.auth.isConfigured()) {
      return reply
        .status(503)
        .send({ message: 'Dashboard login is not configured' });
    }
    const redirect = (path: string, cookies: string[]) =>
      reply
        .status(302)
        .header('Set-Cookie', cookies)
        .header('Location', `${this.auth.publicUrl}${path}`)
        .send();
    const clearState = this.auth.clearStateCookie();

    const expected = readCookie(request.headers.cookie, STATE_COOKIE);
    if (!code || !this.auth.stateMatches(expected, state)) {
      return redirect('/login?error=state', [clearState]);
    }

    let user: SessionUser;
    try {
      user = await this.auth.fetchDiscordUser(code);
    } catch (error) {
      this.logger.warn(`Discord login failed: ${(error as Error).message}`);
      return redirect('/login?error=failed', [clearState]);
    }
    if (!this.auth.isAllowed(user.id)) {
      this.logger.warn(`Login refused for ${user.username} (${user.id})`);
      return redirect('/login?error=forbidden', [clearState]);
    }

    this.logger.log(`Dashboard login: ${user.username} (${user.id})`);
    return redirect('/', [
      clearState,
      this.auth.sessionCookie(this.auth.signSession(user)),
    ]);
  }

  @Get('me')
  @UseGuards(SessionGuard)
  me(@Req() request: FastifyRequest & { user: SessionUser }): SessionUser {
    return request.user;
  }

  @Post('logout')
  logout(@Res() reply: FastifyReply) {
    return reply
      .status(204)
      .header('Set-Cookie', this.auth.clearSessionCookie())
      .send();
  }
}
