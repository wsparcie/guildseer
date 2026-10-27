import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { DiscordModule } from './modules/discord/discord.module';
import { DatabaseModule } from './modules/database/database.module';
import { ApiModule } from './modules/api/api.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthController } from './health.controller';
import databaseConfig from './config/database.config';
import discordConfig from './config/discord.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, discordConfig],
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    DiscordModule,
    ApiModule,
    AuthModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
