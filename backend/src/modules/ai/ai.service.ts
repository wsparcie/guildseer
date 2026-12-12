import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ActivityService } from '../analytics/activity.service';
import { RedisService } from '../database/redis.service';
import { AiMemoryService } from './ai-memory.service';
import { AiTools, TOOL_DECLARATIONS, ToolContext } from './ai-tools';
import {
  GeminiClient,
  GeminiContent,
  GeminiError,
  textOf,
} from './gemini.client';
import { GuildProfileService, Language, Tone } from './guild-profile.service';
import { chatSystemPrompt, summarySystemPrompt } from './prompts';

const MAX_TOOL_ROUNDS = 6;
const RATE_LIMIT = 10;
const RATE_WINDOW_SECONDS = 600;
const SUMMARY_CACHE_SECONDS = 30 * 60;

const DEFAULT_USER_DAILY = 100;
const DEFAULT_GUILD_DAILY = 100;
const DEFAULT_GLOBAL_DAILY = 1000;
const DAY_SECONDS = 25 * 60 * 60; // a little over a day so date keys expire

export class AiUnavailableError extends Error {}
export class AiRateLimitError extends Error {}
/** The guild's admin turned AI off for this server (`GuildProfile.aiEnabled`). */
export class AiDisabledError extends Error {}

export interface AskParams extends ToolContext {
  guildName: string;
  username: string;
  botName: string;
  question: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private gemini: GeminiClient,
    private tools: AiTools,
    private memory: AiMemoryService,
    private profiles: GuildProfileService,
    private activity: ActivityService,
    private redis: RedisService,
    private config: ConfigService,
  ) {}

  get enabled() {
    return this.gemini.enabled && !this.killSwitch;
  }

  get model() {
    return this.gemini.model;
  }

  get killSwitch(): boolean {
    const value = (this.config.get<string>('AI_KILL_SWITCH') ?? '')
      .trim()
      .toLowerCase();
    return ['1', 'true', 'yes', 'on'].includes(value);
  }

  private budget(name: string, fallback: number): number {
    const value = Number(this.config.get<string>(name));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  }

  private async enforceBudget(userId: string, guildId: string) {
    await this.limit(`ai:rate:${userId}`, RATE_LIMIT, RATE_WINDOW_SECONDS);
    const day = new Date().toISOString().slice(0, 10);
    await this.limit(
      `ai:day:user:${userId}:${day}`,
      this.budget('AI_USER_DAILY_LIMIT', DEFAULT_USER_DAILY),
      DAY_SECONDS,
    );
    await this.limit(
      `ai:day:guild:${guildId}:${day}`,
      this.budget('AI_GUILD_DAILY_LIMIT', DEFAULT_GUILD_DAILY),
      DAY_SECONDS,
    );
    await this.limit(
      `ai:day:global:${day}`,
      this.budget('AI_GLOBAL_DAILY_LIMIT', DEFAULT_GLOBAL_DAILY),
      DAY_SECONDS,
    );
  }

  async ask(p: AskParams): Promise<string> {
    this.assertEnabled();
    const profile = await this.profiles.get(p.guildId);
    // Per-guild opt-out: an admin can disable AI for this server. Checked before any
    // budget is spent so a disabled guild cannot be charged.
    if (profile.aiEnabled === false)
      throw new AiDisabledError('AI is disabled for this server');
    await this.enforceBudget(p.userId, p.guildId);

    const [guildNotes, userNotes, history] = await Promise.all([
      this.profiles.guildNotes(p.guildId),
      this.profiles.userNotes(p.guildId, p.userId),
      this.memory.history(p.guildId, p.userId),
    ]);
    const system = chatSystemPrompt({
      botName: p.botName,
      guildName: p.guildName,
      username: p.username,
      canManage: p.canManage,
      language: profile.language as Language,
      tone: profile.tone as Tone,
      now: new Date(),
      guildNotes: guildNotes.map((n) => n.text),
      userNotes: userNotes.map((n) => n.text),
    });

    const contents: GeminiContent[] = [
      ...history,
      { role: 'user', parts: [{ text: p.question }] },
    ];
    let answer = '';
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const reply = await this.call(() =>
        this.gemini.generate({ system, contents, tools: TOOL_DECLARATIONS }),
      );
      contents.push(reply);
      const calls = reply.parts.filter((part) => part.functionCall);
      if (calls.length === 0) {
        answer = textOf(reply);
        break;
      }
      const responses = await Promise.all(
        calls.map(async ({ functionCall }) => ({
          functionResponse: {
            name: functionCall!.name,
            response: await this.tools.run(
              functionCall!.name,
              functionCall!.args ?? {},
              p,
            ),
          },
        })),
      );
      this.logger.debug(
        `tools: ${calls.map((c) => c.functionCall!.name).join(', ')}`,
      );
      contents.push({ role: 'user', parts: responses });
    }

    answer ||=
      profile.language === 'en'
        ? 'I could not put an answer together this time.'
        : 'Tym razem nie udało mi się ułożyć odpowiedzi.';
    await this.memory.remember(p.guildId, p.userId, p.question, answer);
    return answer;
  }

  async summarize(p: {
    guildId: string;
    guildName: string;
    userId?: string;
    requesterId: string;
  }): Promise<string> {
    this.assertEnabled();
    const profile = await this.profiles.get(p.guildId);
    // Per-guild opt-out: the dashboard summary route must honour the same switch as
    // the Discord commands, or an admin's "AI off" decision is silently bypassed.
    if (profile.aiEnabled === false)
      throw new AiDisabledError('AI is disabled for this server');
    const key = `ai:summary:${p.guildId}:${p.userId ?? 'server'}:${profile.language}`;
    const cached = await this.redis.get(key);
    if (cached) return cached;
    await this.enforceBudget(p.requesterId, p.guildId);

    const data = p.userId
      ? await this.memberData(p.guildId, p.userId)
      : await this.serverData(p.guildId);
    if (!data) {
      return profile.language === 'en'
        ? 'No data about this member yet.'
        : 'Brak danych o tym członku.';
    }

    const subject = p.userId
      ? `the member ${(data as { username?: string }).username}`
      : `the server "${p.guildName}"`;
    const reply = await this.call(() =>
      this.gemini.generate({
        system: summarySystemPrompt(profile.language as Language),
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Summarise the activity of ${subject}. Hours are Polish time, hour index 0 = midnight, weekday index 0 = Monday.\n\nData (JSON):\n${JSON.stringify(data)}`,
              },
            ],
          },
        ],
      }),
    );
    const text = textOf(reply);
    if (text) await this.redis.set(key, text, SUMMARY_CACHE_SECONDS);
    return text;
  }

  private async serverData(guildId: string) {
    const [
      overview,
      perDay,
      rhythm,
      heatmap,
      channels,
      voice,
      members,
      growth,
    ] = await Promise.all([
      this.activity.overview(guildId, 7),
      this.activity.daily(guildId, 14),
      this.activity.rhythm(guildId, 14),
      this.activity.heatmap(guildId, 14),
      this.activity.topChannels(guildId, 7, 8),
      this.activity.voiceChannels(guildId, 7, 5),
      this.activity.topMembers(guildId, 7, 5),
      this.activity.memberTrend(guildId, 30),
    ]);
    return {
      overview,
      messagesPerDay: perDay,
      rhythm,
      heatmap,
      topTextChannels: channels,
      topVoiceChannels: voice,
      topMembers: members,
      memberGrowth: {
        joins: growth.reduce((n, d) => n + d.joins, 0),
        leaves: growth.reduce((n, d) => n + d.leaves, 0),
        perDay: growth,
      },
    };
  }

  private async memberData(guildId: string, userId: string) {
    const [member, perDay, rhythm, channels, voice] = await Promise.all([
      this.activity.member(guildId, userId),
      this.activity.daily(guildId, 14, userId),
      this.activity.rhythm(guildId, 14, userId),
      this.activity.topChannels(guildId, 30, 5, userId),
      this.activity.voiceChannels(guildId, 7, 5, userId),
    ]);
    return (
      member && {
        ...member,
        messagesPerDay: perDay,
        rhythm,
        topTextChannels: channels,
        topVoiceChannels: voice,
      }
    );
  }

  private assertEnabled() {
    if (!this.enabled) throw new AiUnavailableError('AI is not configured');
  }

  private async limit(key: string, max: number, windowSeconds: number) {
    const count = await this.redis.incr(key, windowSeconds);
    if (count > max) {
      this.logger.warn(`AI rate/budget limit exceeded: ${key}`);
      throw new AiRateLimitError('Too many AI requests');
    }
  }

  private async call(fn: () => Promise<GeminiContent>) {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof GeminiError) this.logger.error(error.message);
      throw new AiUnavailableError('The AI request failed');
    }
  }
}
