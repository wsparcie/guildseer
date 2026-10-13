import { Controller, Get, Query, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ApiService } from './api.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('api')
@Controller('api')
//@UseGuards(JwtAuthGuard)
//@ApiBearerAuth()
export class ApiController {
  constructor(private apiService: ApiService) {}

  // Global scope endpoints
  @Get('users')
  @ApiOperation({ summary: 'Get all users with stats' })
  async getUsers(@Query('limit') limit?: number) {
    return this.apiService.getUsers(limit || 50);
  }

  @Get('guilds')
  @ApiOperation({ summary: 'Get all guilds with stats' })
  async getGuilds(@Query('limit') limit?: number) {
    return this.apiService.getGuilds(limit || 50);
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
    @Query('days') days: number = 7,
  ) {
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
    @Query('days') days: number = 7,
  ) {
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
