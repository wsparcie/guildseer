import { Module } from '@nestjs/common';
import { MessageComponentsModule, NecordModule } from 'necord';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DiscordService } from './discord.service';
import { DiscordGateway } from './discord.gateway';
import { DiscordCommands } from './discord.commands';
import { DatabaseModule } from '../database/database.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { AiModule } from '../ai/ai.module';
import { AiCommands } from './ai.commands';
import { ConfigCommands } from './config.commands';
import { PrivacyCommands } from './privacy.commands';
import { SetupCommands } from './setup.commands';
import { AiListener } from './ai.listener';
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
    AnalyticsModule,
    AiModule,
    MessageComponentsModule,
  ],
  providers: [
    DiscordService,
    DiscordGateway,
    DiscordCommands,
    AiCommands,
    ConfigCommands,
    PrivacyCommands,
    SetupCommands,
    AiListener,
  ],
  exports: [DiscordService],
})
export class DiscordModule {}
