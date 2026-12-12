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
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AuthService, STATE_COOKIE, type SessionUser } from './auth.service';
import { readCookie } from './cookies';
import { SessionGuard } from './session.guard';
import { sanitizeLog } from '../../common/log-sanitize';

@ApiExcludeController()
@Controller('auth')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private auth: AuthService) {}

  @Get('discord')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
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
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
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
      // Audit the failed login attempt (CSRF-state mismatch or missing code) without
      // logging the sensitive values themselves.
      this.logger.warn(
        `OAuth callback rejected: state mismatch or missing code from ${sanitizeLog(request.ip)}`,
      );
      return redirect('/login?error=state', [clearState]);
    }

    let user: SessionUser;
    try {
      user = await this.auth.login(code);
    } catch (error) {
      this.logger.warn(`Discord login failed: ${(error as Error).message}`);
      return redirect('/login?error=failed', [clearState]);
    }

    this.logger.log(
      `Dashboard login: ${sanitizeLog(user.username)} (${user.id}, ${user.guilds.length} guilds) from ${sanitizeLog(request.ip)}`,
    );
    const epoch = await this.auth.currentEpoch(user.id);
    return redirect('/dashboard', [
      clearState,
      this.auth.sessionCookie(this.auth.signSession(user, epoch)),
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

  @Post('logout-all')
  @UseGuards(SessionGuard)
  async logoutAll(
    @Req() request: FastifyRequest & { user: SessionUser },
    @Res() reply: FastifyReply,
  ) {
    await this.auth.logoutEverywhere(request.user.id);
    return reply
      .status(204)
      .header('Set-Cookie', this.auth.clearSessionCookie())
      .send();
  }
}
