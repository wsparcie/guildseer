import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiService } from './api.service';
import { SessionGuard } from '../auth/session.guard';
import type { SessionUser } from '../auth/auth.service';
import { ActivityService } from '../analytics/activity.service';
import { AiRateLimitError, AiService } from '../ai/ai.service';

export class LimitQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

export class DaysQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  days?: number;
}

@ApiTags('api')
@Controller('api')
@UseGuards(SessionGuard)
export class ApiController {
  constructor(
    private apiService: ApiService,
    private activity: ActivityService,
    private ai: AiService,
  ) {}

  // AI and activity endpoints of the dashboard
  @Get('ai/status')
  @ApiOperation({ summary: 'Whether the AI is configured' })
  aiStatus() {
    return { enabled: this.ai.enabled, model: this.ai.model };
  }

  @Get('guilds/:guildId/activity')
  @ApiOperation({ summary: 'Activity rhythm, days, text and voice channels' })
  async getGuildActivity(
    @Param('guildId') guildId: string,
    @Query('userId') userId?: string,
  ) {
    const [daily, rhythm, channels, voice] = await Promise.all([
      this.activity.daily(guildId, 14, userId),
      this.activity.rhythm(guildId, 14, userId),
      this.activity.topChannels(guildId, 14, 8, userId),
      this.activity.voiceChannels(guildId, 7, 8, userId),
    ]);
    return { daily, rhythm, channels, voice };
  }

  @Post('guilds/:guildId/summary')
  @ApiOperation({ summary: 'AI summary of a guild, or of one member in it' })
  async getSummary(
    @Param('guildId') guildId: string,
    @Body() body: { userId?: string } = {},
    @Req() request: { user: SessionUser },
  ) {
    if (!this.ai.enabled) {
      throw new HttpException(
        'AI is not configured',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    const guild = await this.apiService.getGuild(guildId);
    try {
      const text = await this.ai.summarize({
        guildId,
        guildName: (guild?.name as { value?: string } | null)?.value ?? guildId,
        userId: typeof body?.userId === 'string' ? body.userId : undefined,
        requesterId: request.user.id,
      });
      return { text };
    } catch (error) {
      throw new HttpException(
        error instanceof AiRateLimitError
          ? 'Too many AI requests'
          : 'The AI request failed',
        error instanceof AiRateLimitError
          ? HttpStatus.TOO_MANY_REQUESTS
          : HttpStatus.BAD_GATEWAY,
      );
    }
  }

  // Global scope endpoints
  @Get('users')
  @ApiOperation({ summary: 'Get all users with stats' })
  async getUsers(@Query() query: LimitQueryDto) {
    const limit = query.limit ?? 50;
    return this.apiService.getUsers(limit);
  }

  @Get('guilds')
  @ApiOperation({ summary: 'Get all guilds with stats' })
  async getGuilds(@Query() query: LimitQueryDto) {
    const limit = query.limit ?? 50;
    return this.apiService.getGuilds(limit);
  }

  // User scope endpoints
  @Get('users/:userId')
  @ApiOperation({ summary: 'Get user details' })
  async getUser(@Param('userId') userId: string) {
    return this.apiService.getUser(userId);
  }

  @Get('users/:userId/guilds')
  @ApiOperation({ summary: 'Get user guilds' })
  async getUserGuilds(@Param('userId') userId: string) {
    return this.apiService.getUserGuilds(userId);
  }

  @Get('users/:userId/activity')
  @ApiOperation({ summary: 'Get user activity timeline' })
  async getUserActivity(
    @Param('userId') userId: string,
    @Query() query: DaysQueryDto,
  ) {
    const days = query.days ?? 7;
    return this.apiService.getUserActivity(userId, days);
  }

  // Guild scope endpoints
  @Get('guilds/:guildId')
  @ApiOperation({ summary: 'Get guild details' })
  async getGuild(@Param('guildId') guildId: string) {
    return this.apiService.getGuild(guildId);
  }

  @Get('guilds/:guildId/users')
  @ApiOperation({ summary: 'Get guild users' })
  async getGuildUsers(@Param('guildId') guildId: string) {
    return this.apiService.getGuildUsers(guildId);
  }

  @Get('guilds/:guildId/stats')
  @ApiOperation({ summary: 'Get guild statistics' })
  async getGuildStats(@Param('guildId') guildId: string) {
    return this.apiService.getGuildStats(guildId);
  }

  @Get('guilds/:guildId/channels/:channelId/messages')
  @ApiOperation({ summary: 'Get channel message stats' })
  async getChannelMessages(
    @Param('guildId') guildId: string,
    @Param('channelId') channelId: string,
    @Query() query: DaysQueryDto,
  ) {
    const days = query.days ?? 7;
    return this.apiService.getChannelMessages(guildId, channelId, days);
  }

  // Live data endpoints
  @Get('live/users')
  @ApiOperation({ summary: 'Get live user data' })
  async getLiveUsers() {
    return this.apiService.getLiveUsers();
  }

  @Get('live/guilds/:guildId')
  @ApiOperation({ summary: 'Get live guild data' })
  async getLiveGuild(@Param('guildId') guildId: string) {
    return this.apiService.getLiveGuild(guildId);
  }
}
