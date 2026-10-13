import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private databaseService: DatabaseService,
  ) {}

  async validateDiscordUser(profile: any): Promise<any> {
    // Find or create user from Discord profile
    const user = await this.databaseService.upsertUser({
      id: profile.id,
      tag: `${profile.username}#${profile.discriminator}`,
      username: profile.username,
      avatar: profile.avatar
        ? {
            url: `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`,
            timestamp: new Date(),
          }
        : null,
      status: {
        value: 'offline',
        timestamp: new Date(),
      },
      customStatus: null,
      activities: [],
    });

    return user;
  }

  async login(user: any) {
    const payload = {
      sub: user.id,
      username: user.username,
      tag: user.tag,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        username: user.username,
        tag: user.tag,
        avatar: user.avatar,
      },
    };
  }

  async validateJwtPayload(payload: any): Promise<any> {
    const user = await this.databaseService.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) {
      throw new UnauthorizedException();
    }

    return user;
  }
}
