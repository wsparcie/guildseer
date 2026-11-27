import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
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
    // Global limiter (per client IP): a coarse safety net for every route. The auth
    // routes tighten this with @Throttle. Behind the dashboard proxy the real IP comes
    // from X-Forwarded-For (Fastify is started with trustProxy, see main.ts).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 600 }]),
    DatabaseModule,
    DiscordModule,
    ApiModule,
    AuthModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
