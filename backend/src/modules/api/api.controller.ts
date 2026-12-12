import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  MessageEvent,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { FastifyReply } from 'fastify';
import { Observable, from, interval } from 'rxjs';
import { startWith, switchMap } from 'rxjs';
import { ApiService } from './api.service';
import { SessionGuard } from '../auth/session.guard';
import type { SessionUser } from '../auth/auth.service';
import { ActivityService } from '../analytics/activity.service';
import { AiDisabledError, AiRateLimitError, AiService } from '../ai/ai.service';
import { LANGUAGES, TONES } from '../ai/guild-profile.service';
import { PrivacyService } from '../database/privacy.service';

interface AuthedRequest {
  user: SessionUser;
}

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

export class GuildSettingsDto {
  @IsOptional()
  @IsIn([...LANGUAGES])
  language?: string;

  @IsOptional()
  @IsIn([...TONES])
  tone?: string;

  @IsOptional()
  @IsBoolean()
  aiEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  storeContent?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  retentionDays?: number;

  @IsOptional()
  @IsBoolean()
  skipNsfw?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludedChannelIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aiChannelIds?: string[];
}

@ApiTags('api')
@Controller('api')
@UseGuards(SessionGuard)
export class ApiController {
  private readonly logger = new Logger(ApiController.name);

  constructor(
    private apiService: ApiService,
    private activity: ActivityService,
    private ai: AiService,
    private privacy: PrivacyService,
  ) {}

  private readGuilds(request: AuthedRequest): string[] {
    return request.user.guilds;
  }

  private adminGuilds(request: AuthedRequest): string[] {
    return request.user.adminGuilds;
  }

  @Get('ai/status')
  @ApiOperation({ summary: 'Whether the AI is configured' })
  aiStatus() {
    return { enabled: this.ai.enabled, model: this.ai.model };
  }

  @Get('guilds/:guildId/activity')
  @ApiOperation({ summary: 'Activity rhythm, days, text and voice channels' })
  async getGuildActivity(
    @Param('guildId') guildId: string,
    @Query('userId') userId: string | undefined,
    @Req() request: AuthedRequest,
  ) {
    const scope = userId ? this.adminGuilds(request) : this.readGuilds(request);
    this.apiService.assertGuildPublic(guildId, scope);
    const [daily, longTerm, rhythm, heatmap, channels, voice, membership] =
      await Promise.all([
        this.activity.daily(guildId, 14, userId),
        this.activity.dailyLongTerm(guildId, 180),
        this.activity.rhythm(guildId, 14, userId),
        this.activity.heatmap(guildId, 14, userId),
        this.activity.topChannels(guildId, 14, 8, userId),
        this.activity.voiceChannels(guildId, 7, 8, userId),
        this.activity.memberTrend(guildId, 30),
      ]);
    return { daily, longTerm, rhythm, heatmap, channels, voice, membership };
  }

  @Post('guilds/:guildId/summary')
  @ApiOperation({ summary: 'AI summary of a guild, or of one member in it' })
  async getSummary(
    @Param('guildId') guildId: string,
    @Body() body: { userId?: string } = {},
    @Req() request: AuthedRequest,
  ) {
    const scope = body?.userId
      ? this.adminGuilds(request)
      : this.readGuilds(request);
    this.apiService.assertGuildPublic(guildId, scope);
    if (!this.ai.enabled) {
      throw new HttpException(
        'AI is not configured',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    const guild = await this.apiService.getGuild(
      guildId,
      this.readGuilds(request),
    );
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
          : error instanceof AiDisabledError
            ? 'AI is disabled for this server'
            : 'The AI request failed',
        error instanceof AiRateLimitError
          ? HttpStatus.TOO_MANY_REQUESTS
          : error instanceof AiDisabledError
            ? HttpStatus.FORBIDDEN
            : HttpStatus.BAD_GATEWAY,
      );
    }
  }

  @Get('users')
  @ApiOperation({ summary: 'Get all users with stats (scoped to your guilds)' })
  async getUsers(@Query() query: LimitQueryDto, @Req() request: AuthedRequest) {
    return this.apiService.getUsers(
      query.limit ?? 50,
      this.adminGuilds(request),
    );
  }

  @Get('guilds')
  @ApiOperation({
    summary: 'Get all guilds with stats (the ones you admin or moderate)',
  })
  async getGuilds(
    @Query() query: LimitQueryDto,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getGuilds(
      query.limit ?? 50,
      this.readGuilds(request),
    );
  }

  @Get('users/:userId')
  @ApiOperation({ summary: 'Get user details' })
  async getUser(
    @Param('userId') userId: string,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getUser(userId, this.adminGuilds(request));
  }

  @Get('users/:userId/guilds')
  @ApiOperation({ summary: 'Get user guilds' })
  async getUserGuilds(
    @Param('userId') userId: string,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getUserGuilds(userId, this.adminGuilds(request));
  }

  @Get('users/:userId/activity')
  @ApiOperation({ summary: 'Get user activity timeline' })
  async getUserActivity(
    @Param('userId') userId: string,
    @Query() query: DaysQueryDto,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getUserActivity(
      userId,
      query.days ?? 7,
      this.adminGuilds(request),
    );
  }

  @Get('guilds/:guildId')
  @ApiOperation({ summary: 'Get guild details' })
  async getGuild(
    @Param('guildId') guildId: string,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getGuild(guildId, this.readGuilds(request));
  }

  @Get('guilds/:guildId/users')
  @ApiOperation({ summary: 'Get guild users' })
  async getGuildUsers(
    @Param('guildId') guildId: string,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getGuildUsers(guildId, this.adminGuilds(request));
  }

  @Get('guilds/:guildId/stats')
  @ApiOperation({ summary: 'Get guild statistics' })
  async getGuildStats(
    @Param('guildId') guildId: string,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getGuildStats(guildId, this.readGuilds(request));
  }

  @Get('guilds/:guildId/settings')
  @ApiOperation({ summary: 'Get per-guild tracking and AI settings' })
  async getGuildSettings(
    @Param('guildId') guildId: string,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getSettings(guildId, this.adminGuilds(request));
  }

  @Patch('guilds/:guildId/settings')
  @ApiOperation({ summary: 'Update per-guild tracking and AI settings' })
  async updateGuildSettings(
    @Param('guildId') guildId: string,
    @Body() body: GuildSettingsDto,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService
      .updateSettings(guildId, this.adminGuilds(request), body)
      .then((profile) => {
        this.logger.log(
          `Settings changed for guild ${guildId} by ${request.user.id}: ${Object.keys(body).join(',') || '(none)'}`,
        );
        return profile;
      });
  }

  @Get('guilds/:guildId/channels/:channelId/messages')
  @ApiOperation({ summary: 'Get channel message stats' })
  async getChannelMessages(
    @Param('guildId') guildId: string,
    @Param('channelId') channelId: string,
    @Query() query: DaysQueryDto,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getChannelMessages(
      guildId,
      channelId,
      query.days ?? 7,
      this.adminGuilds(request),
    );
  }

  @Get('guilds/:guildId/export')
  @ApiOperation({ summary: "Export a guild's stats as JSON or CSV" })
  async exportGuild(
    @Param('guildId') guildId: string,
    @Query('format') format: string | undefined,
    @Req() request: AuthedRequest,
    @Res() reply: FastifyReply,
  ) {
    const result = await this.apiService.guildExport(
      guildId,
      this.adminGuilds(request),
      format === 'csv' ? 'csv' : 'json',
    );
    this.logger.log(
      `Guild ${guildId} exported (${format === 'csv' ? 'csv' : 'json'}) by ${request.user.id}`,
    );
    return reply
      .header('Content-Type', result.contentType)
      .header(
        'Content-Disposition',
        `attachment; filename="${result.filename}"`,
      )
      .send(result.body);
  }

  @Delete('guilds/:guildId/data')
  @ApiOperation({ summary: 'Delete all data the bot holds for a guild' })
  async deleteGuildData(
    @Param('guildId') guildId: string,
    @Req() request: AuthedRequest,
  ) {
    this.apiService.assertGuildPublic(guildId, this.adminGuilds(request));
    await this.privacy.deleteGuild(guildId);
    this.logger.log(
      `All data for guild ${guildId} deleted by ${request.user.id}`,
    );
    return { deleted: true };
  }

  @Sse('guilds/:guildId/live')
  @ApiOperation({ summary: 'Server-sent live activity counts (every 10s)' })
  liveActivity(
    @Param('guildId') guildId: string,
    @Req() request: AuthedRequest,
  ): Observable<MessageEvent> {
    this.apiService.assertGuildPublic(guildId, this.readGuilds(request));
    const build = async (): Promise<MessageEvent> => {
      const [overview, trend] = await Promise.all([
        this.activity.overview(guildId, 1),
        this.activity.memberTrend(guildId, 1),
      ]);
      const today = trend[trend.length - 1] ?? { joins: 0, leaves: 0 };
      return {
        data: {
          at: new Date().toISOString(),
          ...overview,
          joinsToday: today.joins,
          leavesToday: today.leaves,
        },
      };
    };
    return interval(10_000).pipe(
      startWith(0),
      switchMap(() => from(build())),
    );
  }

  @Get('live/users')
  @ApiOperation({ summary: 'Get live user data' })
  async getLiveUsers(@Req() request: AuthedRequest) {
    return this.apiService.getLiveUsers(this.adminGuilds(request));
  }

  @Get('live/guilds/:guildId')
  @ApiOperation({ summary: 'Get live guild data' })
  async getLiveGuild(
    @Param('guildId') guildId: string,
    @Req() request: AuthedRequest,
  ) {
    return this.apiService.getLiveGuild(guildId, this.adminGuilds(request));
  }
}
