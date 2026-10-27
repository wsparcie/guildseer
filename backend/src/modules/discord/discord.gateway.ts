import { Injectable, Logger } from '@nestjs/common';
import { Context, On, Once } from 'necord';
import {
  Client,
  Collection,
  Guild,
  GuildMember,
  Message,
  VoiceState,
  User,
} from 'discord.js';
import { DiscordService } from './discord.service';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class DiscordGateway {
  private readonly logger = new Logger(DiscordGateway.name);
  private memberSyncQueue: Map<
    string,
    { userId: string; guildId: string; timestamp: number }[]
  > = new Map();
  private lastMemberFetch: Map<string, number> = new Map();
  private readonly MEMBER_FETCH_COOLDOWN = 60000; // 1 minute in milliseconds
  private client: Client | null = null;

  constructor(private discordService: DiscordService) {}

  @Once('ready')
  public async onReady(@Context() [client]: [Client]): Promise<void> {
    if (!client.user) {
      this.logger.error('Client user is not available');
      return;
    }

    this.client = client;

    this.logger.log(`Bot logged in as ${client.user.username}`);

    await this.initialSync(client);
  }

  @On('guildCreate')
  public async onGuildJoin(@Context() [guild]: [Guild]): Promise<void> {
    this.logger.log(`Joined guild: ${guild.name} (${guild.memberCount} members)`);
    await this.discordService.syncGuild(guild);
    await this.syncAllMembers(guild);
  }

  @On('guildMemberAdd')
  public async onGuildMemberAdd(
    @Context() [member]: [GuildMember],
  ): Promise<void> {
    await this.discordService.syncUser(member.user);
    await this.discordService.syncUserGuild(member, member.guild.id);
  }

  @On('guildMemberUpdate')
  public async onGuildMemberUpdate(
    @Context() [oldMember, newMember]: [GuildMember, GuildMember],
  ): Promise<void> {
    await this.discordService.syncUser(newMember.user);
    await this.discordService.syncUserGuild(newMember, newMember.guild.id);
  }

  @On('messageCreate')
  public async onMessage(@Context() [message]: [Message]): Promise<void> {
    if (message.author.bot || !message.guild) return;

    await this.discordService.trackMessage(message);
  }

  @On('voiceStateUpdate')
  public async onVoiceStateUpdate(
    @Context() [oldState, newState]: [VoiceState, VoiceState],
  ): Promise<void> {
    await this.discordService.trackVoiceState(newState);
  }

  @On('presenceUpdate')
  public async onPresenceUpdate(
    @Context() [oldPresence, newPresence]: [any, any],
  ): Promise<void> {
    if (!newPresence?.user) return;

    await this.discordService.syncUser(
      this.withPresence(newPresence.user, newPresence),
    );
  }

  @Cron(CronExpression.EVERY_MINUTE)
  public async syncQueuedMembers(): Promise<void> {
    this.logger.debug('Processing member sync queue...');
    
    const now = Date.now();
    let syncedCount = 0;
    
    for (const [guildId, queue] of this.memberSyncQueue.entries()) {
      const lastFetch = this.lastMemberFetch.get(guildId) || 0;
      
      if (now - lastFetch >= this.MEMBER_FETCH_COOLDOWN && queue.length > 0) {
        const memberData = queue.shift();
        if (memberData) {
          try {
            await this.fetchAndSyncMember(guildId, memberData.userId);
            this.lastMemberFetch.set(guildId, now);
            syncedCount++;
          } catch (error) {
            this.logger.error(`Failed to sync member ${memberData.userId} from guild ${guildId}:`, error);
            queue.push(memberData);
          }
        }
      }
    }
    
    if (syncedCount > 0) {
      this.logger.log(`Synced ${syncedCount} members from queue`);
    }
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  public async syncLiveData(): Promise<void> {
    this.logger.debug('Syncing live data...');
  }

  private async fetchAndSyncMember(
    guildId: string,
    userId: string,
  ): Promise<void> {
    if (!this.client) return;
    
    const guild = this.client.guilds.cache.get(guildId);
    if (!guild) return;
    
    try {
      const member = await guild.members.fetch(userId);
      await this.discordService.syncUser(member.user);
      await this.discordService.syncUserGuild(member, guild.id);
    } catch (error: any) {
      if (error.status === 429) {
        this.logger.warn(
          `Rate limited when fetching member ${userId} from guild ${guildId}`,
        );
        throw error;
      }
      this.logger.debug(
        `Member ${userId} no longer accessible in guild ${guildId}`,
      );
    }
  }

  private queueMemberSync(guildId: string, userId: string): void {
    if (!this.memberSyncQueue.has(guildId)) {
      this.memberSyncQueue.set(guildId, []);
    }
    
    const queue = this.memberSyncQueue.get(guildId)!;
    const exists = queue.some((item) => item.userId === userId);
    
    if (!exists) {
      queue.push({
        userId,
        guildId,
        timestamp: Date.now(),
      });
    }
  }

  private queueAllGuildMembers(guild: Guild): void {
    this.logger.log(`Guild ${guild.name} members will be synced as they become active`);
  }

  private async initialSync(client: Client): Promise<void> {
    this.logger.log('Starting optimized initial sync...');

    for (const guild of client.guilds.cache.values()) {
      await this.discordService.syncGuild(guild);
      await this.syncAllMembers(guild);
    }

    this.logger.log('Initial sync completed');
  }

  private async syncAllMembers(guild: Guild): Promise<void> {
    let members: Collection<string, GuildMember>;
    try {
      members = await guild.members.fetch({ withPresences: true });
    } catch (error) {
      this.logger.error(`Failed to fetch members of ${guild.name}:`, error);
      return;
    }

    let synced = 0;
    for (const member of members.values()) {
      try {
        await this.discordService.syncUser(
          this.withPresence(member.user, member.presence),
        );
        await this.discordService.syncUserGuild(member, guild.id);
        synced++;
      } catch (error) {
        this.logger.error(
          `Failed to sync member ${member.id} of ${guild.name}:`,
          error,
        );
      }
    }
    this.logger.log(
      `Synced ${synced}/${members.size} members of ${guild.name}`,
    );
  }

  private withPresence(user: User, presence: unknown) {
    return {
      id: user.id,
      tag: user.tag,
      username: user.username,
      avatar: user.avatar,
      presence,
    };
  }
}
