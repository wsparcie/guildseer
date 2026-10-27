import { Module } from '@nestjs/common';
import { NecordModule } from 'necord';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DiscordService } from './discord.service';
import { DiscordGateway } from './discord.gateway';
import { DiscordCommands } from './discord.commands';
import { DatabaseModule } from '../database/database.module';
import { developmentGuilds } from '../../config/discord.config';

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
          development: developmentGuilds(
            configService.get<string>('DISCORD_DEVELOPMENT_GUILD_ID'),
          ),
        };
      },
      inject: [ConfigService],
    }),
    DatabaseModule,
  ],
  providers: [DiscordService, DiscordGateway, DiscordCommands],
  exports: [DiscordService],
})
export class DiscordModule {}
