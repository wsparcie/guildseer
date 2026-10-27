import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { GeminiClient } from './gemini.client';
import { AiTools } from './ai-tools';
import { AiMemoryService } from './ai-memory.service';
import { GuildProfileService } from './guild-profile.service';
import { AiService } from './ai.service';

/** Gemini with tools over the activity data and the Discord API (client from Necord). */
@Module({
  imports: [DatabaseModule, AnalyticsModule],
  providers: [
    GeminiClient,
    AiTools,
    AiMemoryService,
    GuildProfileService,
    AiService,
  ],
  exports: [AiService, AiMemoryService, GuildProfileService],
})
export class AiModule {}
