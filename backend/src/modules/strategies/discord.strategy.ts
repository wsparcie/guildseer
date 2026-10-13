import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, StrategyOptions } from 'passport-discord';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class DiscordStrategy extends PassportStrategy(Strategy, 'discord') {
  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {
    super({
      clientID: configService.get<string>('discord.clientId'),
      clientSecret: configService.get<string>('discord.clientSecret'),
      callbackURL: `${configService.get<string>('API_URL') || 'http://localhost:3001'}/auth/discord/callback`,
      scope: ['identify', 'guilds'],
    } as StrategyOptions);
  }

  async validate(accessToken: string, refreshToken: string, profile: any) {
    return this.authService.validateDiscordUser(profile);
  }
}
