import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, timingSafeEqual } from 'crypto';
import { serializeCookie } from './cookies';

export const SESSION_COOKIE = 'sogga_session';
export const STATE_COOKIE = 'sogga_oauth_state';
const SESSION_SECONDS = 12 * 60 * 60;
const STATE_SECONDS = 10 * 60;
const DISCORD = 'https://discord.com';

export interface SessionUser {
  id: string;
  username: string;
  avatar: string | null;
}

/**
 * Discord OAuth2 login for the dashboard (authorization code flow with a `state`
 * cookie). Only Discord accounts listed in ADMIN_DISCORD_IDS may sign in; the
 * session is an HS256 JWT in an HttpOnly cookie, re-checked against the list on
 * every request. Until JWT_SECRET (32+ characters), DISCORD_CLIENT_ID,
 * DISCORD_CLIENT_SECRET, PUBLIC_URL and ADMIN_DISCORD_IDS are all set, login is off
 * and the API refuses every request; the bot itself keeps running.
 */
@Injectable()
export class AuthService {
  constructor(
    private config: ConfigService,
    private jwt: JwtService,
  ) {
    const secret = this.config.get<string>('JWT_SECRET') ?? '';
    if (secret.length < 32) {
      throw new Error(
        'JWT_SECRET must be set (at least 32 characters) before starting the API.',
      );
    }
  }

  private get secret(): string {
    return this.config.get<string>('JWT_SECRET') ?? '';
  }

  private get clientId(): string {
    return this.config.get<string>('discord.clientId') ?? '';
  }

  private get clientSecret(): string {
    return this.config.get<string>('discord.clientSecret') ?? '';
  }

  /** Public base URL of the dashboard, e.g. https://sogga.wsparcie.dev. */
  get publicUrl(): string {
    return (this.config.get<string>('PUBLIC_URL') ?? '').replace(/\/+$/, '');
  }

  private get redirectUri(): string {
    return `${this.publicUrl}/auth/discord/callback`;
  }

  private adminIds(): Set<string> {
    return new Set(
      (this.config.get<string>('ADMIN_DISCORD_IDS') ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    );
  }

  isConfigured(): boolean {
    return (
      this.secret.length >= 32 &&
      !!this.clientId &&
      !!this.clientSecret &&
      !!this.publicUrl &&
      this.adminIds().size > 0
    );
  }

  isAllowed(discordUserId: string): boolean {
    return this.adminIds().has(discordUserId);
  }

  newState(): string {
    return randomBytes(24).toString('base64url');
  }

  stateMatches(expected?: string, actual?: string): boolean {
    if (!expected || !actual) return false;
    const a = Buffer.from(expected);
    const b = Buffer.from(actual);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  authorizeUrl(state: string): string {
    const query = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'identify',
      state,
    });
    return `${DISCORD}/oauth2/authorize?${query.toString()}`;
  }

  /** Exchanges the OAuth code for an access token and returns the Discord user. */
  async fetchDiscordUser(code: string): Promise<SessionUser> {
    const tokenResponse = await fetch(`${DISCORD}/api/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri,
      }),
    });
    if (!tokenResponse.ok) {
      throw new Error(`token exchange failed: HTTP ${tokenResponse.status}`);
    }
    const { access_token } = (await tokenResponse.json()) as {
      access_token: string;
    };

    const userResponse = await fetch(`${DISCORD}/api/users/@me`, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!userResponse.ok) {
      throw new Error(`user lookup failed: HTTP ${userResponse.status}`);
    }
    const user = (await userResponse.json()) as SessionUser;
    return { id: user.id, username: user.username, avatar: user.avatar };
  }

  signSession(user: SessionUser): string {
    return this.jwt.sign(
      { sub: user.id, username: user.username, avatar: user.avatar },
      { secret: this.secret, expiresIn: SESSION_SECONDS, algorithm: 'HS256' },
    );
  }

  /** The session user, or null if the token is missing, invalid, expired or no longer allowed. */
  verifySession(token?: string): SessionUser | null {
    if (!token || !this.isConfigured()) return null;
    try {
      const payload = this.jwt.verify<{
        sub: string;
        username: string;
        avatar: string | null;
      }>(token, { secret: this.secret, algorithms: ['HS256'] });
      if (!this.isAllowed(payload.sub)) return null;
      return {
        id: payload.sub,
        username: payload.username,
        avatar: payload.avatar,
      };
    } catch {
      return null;
    }
  }

  private cookie(name: string, value: string, maxAge: number, path: string) {
    return serializeCookie(name, value, {
      maxAge,
      path,
      secure: this.publicUrl.startsWith('https://'),
    });
  }

  sessionCookie(token: string): string {
    return this.cookie(SESSION_COOKIE, token, SESSION_SECONDS, '/');
  }

  clearSessionCookie(): string {
    return this.cookie(SESSION_COOKIE, '', 0, '/');
  }

  stateCookie(state: string): string {
    return this.cookie(STATE_COOKIE, state, STATE_SECONDS, '/auth');
  }

  clearStateCookie(): string {
    return this.cookie(STATE_COOKIE, '', 0, '/auth');
  }
}
