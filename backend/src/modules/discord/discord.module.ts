import { Module } from '@nestjs/common';
import { NecordModule } from 'necord';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DiscordService } from './discord.service';
import { DiscordGateway } from './discord.gateway';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [
    NecordModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const token = configService.get<string>('discord.token');
        if (!token) {
          throw new Error('Discord token is not configured');
        }

        return {
          token,
          intents: [
            'Guilds',
            'GuildMembers',
            'GuildMessages',
            'GuildVoiceStates',
            'GuildPresences',
            'MessageContent',
          ],
          development:
            configService
              .get<string>('DISCORD_DEVELOPMENT_GUILD_ID')
              ?.split(',') ?? [],
        };
      },
      inject: [ConfigService],
    }),
    DatabaseModule,
  ],
  providers: [DiscordService, DiscordGateway],
  exports: [DiscordService],
})
export class DiscordModule {}
