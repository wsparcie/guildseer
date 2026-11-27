import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, timingSafeEqual } from 'crypto';
import { RedisService } from '../database/redis.service';
import { serializeCookie } from './cookies';

export const SESSION_COOKIE = 'sogga_session';
export const STATE_COOKIE = 'sogga_oauth_state';
const SESSION_SECONDS = 12 * 60 * 60;
const STATE_SECONDS = 10 * 60;
const DISCORD = 'https://discord.com';

// Discord permission bits. Admins manage a guild; moderators get read-only aggregates.
const ADMINISTRATOR = 0x8n;
const MANAGE_GUILD = 0x20n;
const MODERATION =
  (1n << 1n) | // KICK_MEMBERS
  (1n << 2n) | // BAN_MEMBERS
  (1n << 6n) | // MUTE_MEMBERS
  (1n << 7n) | // DEAFEN_MEMBERS
  (1n << 8n) | // MOVE_MEMBERS
  (1n << 13n) | // MANAGE_MESSAGES
  (1n << 40n); // MODERATE_MEMBERS

export interface SessionUser {
  id: string;
  username: string;
  avatar: string | null;
  /**
   * Guilds the user can read in the dashboard: admins (owner / Manage Server) and
   * moderators (any moderation permission). Queries are scoped to this set.
   */
  guilds: string[];
  /** Guilds the user fully administers; destructive/member/content routes need this. */
  adminGuilds: string[];
}

interface DiscordGuild {
  id: string;
  owner: boolean;
  permissions: string;
}

/**
 * Discord OAuth2 login for the dashboard (authorization code flow with a `state`
 * cookie). Anyone can sign in; the session is an HS256 JWT in an HttpOnly cookie that
 * carries the list of guilds the user can manage (read from the OAuth `guilds` scope).
 * Every API query is then scoped to those guilds, so a user only ever sees the
 * communities they administer. Until JWT_SECRET (32+ characters), DISCORD_CLIENT_ID,
 * DISCORD_CLIENT_SECRET and PUBLIC_URL are all set, login is off and the API refuses
 * every request; the bot itself keeps running.
 */
@Injectable()
export class AuthService {
  constructor(
    private config: ConfigService,
    private jwt: JwtService,
    private redis: RedisService,
  ) {}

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

  isConfigured(): boolean {
    return (
      this.secret.length >= 32 &&
      !!this.clientId &&
      !!this.clientSecret &&
      !!this.publicUrl
    );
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
      scope: 'identify guilds',
      state,
    });
    return `${DISCORD}/oauth2/authorize?${query.toString()}`;
  }

  /**
   * Runs the whole authorization-code flow: exchanges the code for a token, reads the
   * user's identity and the guilds they can manage, and returns a session user.
   */
  async login(code: string): Promise<SessionUser> {
    const { access_token } = await this.exchange(code);
    const [identity, guilds] = await Promise.all([
      this.fetchIdentity(access_token),
      this.fetchGuilds(access_token),
    ]);
    const adminGuilds = this.managedGuildIds(guilds);
    return {
      ...identity,
      guilds: this.readableGuildIds(guilds),
      adminGuilds,
    };
  }

  private async exchange(code: string): Promise<{ access_token: string }> {
    const response = await fetch(`${DISCORD}/api/oauth2/token`, {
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
    if (!response.ok) {
      throw new Error(`token exchange failed: HTTP ${response.status}`);
    }
    return (await response.json()) as { access_token: string };
  }

  private async fetchIdentity(
    accessToken: string,
  ): Promise<Omit<SessionUser, 'guilds' | 'adminGuilds'>> {
    const response = await fetch(`${DISCORD}/api/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) {
      throw new Error(`user lookup failed: HTTP ${response.status}`);
    }
    const user = (await response.json()) as {
      id: string;
      username: string;
      avatar: string | null;
    };
    return { id: user.id, username: user.username, avatar: user.avatar };
  }

  private async fetchGuilds(accessToken: string): Promise<DiscordGuild[]> {
    const response = await fetch(`${DISCORD}/api/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) {
      throw new Error(`guild lookup failed: HTTP ${response.status}`);
    }
    return (await response.json()) as DiscordGuild[];
  }

  /** The guilds where the user is the owner or can Manage Server (full access). */
  managedGuildIds(guilds: DiscordGuild[]): string[] {
    return guilds
      .filter(
        (guild) =>
          guild.owner ||
          (safeBigInt(guild.permissions) & (ADMINISTRATOR | MANAGE_GUILD)) !==
            0n,
      )
      .map((guild) => guild.id);
  }

  /** The guilds the user can read: admins plus anyone with a moderation permission. */
  readableGuildIds(guilds: DiscordGuild[]): string[] {
    return guilds
      .filter((guild) => {
        const permissions = safeBigInt(guild.permissions);
        return (
          guild.owner ||
          (permissions & (ADMINISTRATOR | MANAGE_GUILD | MODERATION)) !== 0n
        );
      })
      .map((guild) => guild.id);
  }

  signSession(user: SessionUser, epoch = 0): string {
    return this.jwt.sign(
      {
        sub: user.id,
        username: user.username,
        avatar: user.avatar,
        guilds: user.guilds,
        adminGuilds: user.adminGuilds,
        epoch,
      },
      { secret: this.secret, expiresIn: SESSION_SECONDS, algorithm: 'HS256' },
    );
  }

  /** Decodes a token into the user plus the session epoch it was signed with. */
  private decode(token?: string): (SessionUser & { epoch: number }) | null {
    if (!token || !this.isConfigured()) return null;
    try {
      const payload = this.jwt.verify<{
        sub: string;
        username: string;
        avatar: string | null;
        guilds: string[];
        adminGuilds?: string[];
        epoch?: number;
      }>(token, { secret: this.secret, algorithms: ['HS256'] });
      return {
        id: payload.sub,
        username: payload.username,
        avatar: payload.avatar,
        guilds: Array.isArray(payload.guilds) ? payload.guilds : [],
        adminGuilds: Array.isArray(payload.adminGuilds)
          ? payload.adminGuilds
          : [],
        epoch: Number(payload.epoch) || 0,
      };
    } catch {
      return null;
    }
  }

  /** The session user, or null if the token is missing, invalid or expired. */
  verifySession(token?: string): SessionUser | null {
    const decoded = this.decode(token);
    if (!decoded) return null;
    const { epoch, ...user } = decoded;
    return user;
  }

  /**
   * Like verifySession, but also checks the user's current session epoch, so
   * /auth/logout-all invalidates every token issued before it. If Redis is down the
   * signature-valid session is still accepted (fail-open) rather than locking everyone
   * out; revocation then takes effect once Redis is back.
   */
  async authorize(token?: string): Promise<SessionUser | null> {
    const decoded = this.decode(token);
    if (!decoded) return null;
    try {
      const current =
        Number(await this.redis.get(this.epochKey(decoded.id))) || 0;
      if (decoded.epoch !== current) return null;
    } catch {
      // Redis unavailable: fall back to the signature check.
    }
    const { epoch, ...user } = decoded;
    return user;
  }

  async currentEpoch(userId: string): Promise<number> {
    try {
      return Number(await this.redis.get(this.epochKey(userId))) || 0;
    } catch {
      return 0;
    }
  }

  /** Invalidates every session for this user (logout everywhere). */
  async logoutEverywhere(userId: string): Promise<void> {
    await this.redis.incrNoExpiry(this.epochKey(userId));
  }

  private epochKey(userId: string): string {
    return `sess:epoch:${userId}`;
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

/** Discord sends permissions as a decimal string; anything unparseable means "none". */
function safeBigInt(value: string | undefined): bigint {
  try {
    return BigInt(value ?? '0');
  } catch {
    return 0n;
  }
}
