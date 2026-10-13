// Storage optimization strategies:

// 1. MESSAGE STORAGE: Only store essential messages
@On('messageCreate')
public async onMessage(@Context() [message]: [Message]): Promise<void> {
  if (message.author.bot || !message.guild) return;
  
  // Only store if message meets criteria:
  const shouldStore = (
    message.content.length > 10 || // Meaningful content
    message.attachments.size > 0 || // Has media
    message.mentions.users.size > 0 || // Mentions someone
    message.content.includes('!') // Command-like
  );
  
  if (shouldStore) {
    await this.discordService.trackMessage(message);
  }
  
  // Always update user activity (lightweight)
  await this.discordService.syncUser(message.author);
}

// 2. VOICE TRACKING: Only store significant events
@On('voiceStateUpdate') 
public async onVoiceStateUpdate(@Context() [oldState, newState]: [VoiceState, VoiceState]): Promise<void> {
  // Only store join/leave events, not mute/unmute spam
  const significantChange = (
    oldState.channelId !== newState.channelId || // Channel change
    (!oldState.channelId && newState.channelId) || // Join
    (oldState.channelId && !newState.channelId) // Leave
  );
  
  if (significantChange) {
    await this.discordService.trackVoiceState(newState);
  }
}

// 3. USER LOGGING: Sample instead of logging everything
private shouldLogUserChange(field: string, oldValue: any, newValue: any): boolean {
  // Don't log frequent changes
  if (field === 'status' && Math.random() > 0.1) return false; // 10% sample
  if (field === 'activities' && Math.random() > 0.05) return false; // 5% sample
  
  // Always log important changes
  if (field === 'username' || field === 'avatar') return true;
  
  return Math.random() > 0.8; // 20% sample for other changes
}

// 4. AGGREGATE DATA: Store summaries instead of raw events
interface DailySummary {
  date: Date;
  userId: string;
  guildId: string;
  messageCount: number;
  voiceMinutes: number;
  statusChanges: number;
}

@Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
async generateDailySummaries(): Promise<void> {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  
  // Aggregate yesterday's data into summaries
  const summaries = await this.prisma.$queryRaw`
    INSERT INTO daily_summaries (date, user_id, guild_id, message_count, voice_minutes)
    SELECT 
      DATE(timestamp) as date,
      user_id,
      guild_id,
      COUNT(*) as message_count,
      COALESCE(SUM(CASE WHEN is_active THEN 1 ELSE 0 END), 0) as voice_minutes
    FROM messages 
    WHERE DATE(timestamp) = ${yesterday}
    GROUP BY DATE(timestamp), user_id, guild_id
  `;
  
  // Delete raw data after aggregation
  await this.prisma.message.deleteMany({
    where: {
      timestamp: {
        gte: yesterday,
        lt: new Date(yesterday.getTime() + 24 * 60 * 60 * 1000)
      }
    }
  });
}
