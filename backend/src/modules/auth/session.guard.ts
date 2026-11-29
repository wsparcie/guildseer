import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AuthService, SESSION_COOKIE, type SessionUser } from './auth.service';
import { readCookie } from './cookies';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<FastifyRequest & { user?: SessionUser }>();
    const user = await this.auth.authorize(
      readCookie(request.headers.cookie, SESSION_COOKIE),
    );
    if (!user) throw new UnauthorizedException();
    request.user = user;
    return true;
  }
}
