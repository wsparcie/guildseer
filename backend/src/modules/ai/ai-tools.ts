import { Injectable } from '@nestjs/common';
import { ChannelType, Client, Guild } from 'discord.js';
import { ActivityService } from '../analytics/activity.service';
import { FunctionDeclaration } from './gemini.client';
import { GuildProfileService } from './guild-profile.service';

/**
 * What the AI may look up (README: "sztuczna inteligencja z dostępem do bazy danych i
 * interfejsu API Discord"). Every tool is bound to the server the question came from and
 * is read-only, apart from saving notes. Message contents are never handed over, and only
 * members with Manage Server may look up someone other than themselves, as with /activity.
 */

const member = {
  type: 'string',
  description:
    'The member: a mention like <@123>, a user id or (part of) a name',
};
const days = (max: number, fallback: number) => ({
  type: 'integer',
  description: `Period in days, 1-${max} (default ${fallback})`,
});

export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'get_server_overview',
    description:
      'Activity of this server: members, messages and active members (with the period before for comparison), voice joins, messages per day, the busiest text and voice channels, and member growth (joins, leaves, net over 30 days).',
    parameters: { type: 'object', properties: { days: days(15, 7) } },
  },
  {
    name: 'get_activity_rhythm',
    description:
      'When people write: message counts by hour of day (Polish time, index 0 = midnight) and by weekday (index 0 = Monday), for the server or one member.',
    parameters: {
      type: 'object',
      properties: {
        days: days(30, 14),
        member: {
          ...member,
          description: `${member.description}. Leave out for the whole server.`,
        },
      },
    },
  },
  {
    name: 'get_top_members',
    description: 'The members who wrote the most messages on this server.',
    parameters: {
      type: 'object',
      properties: {
        days: days(30, 7),
        limit: { type: 'integer', description: 'How many, 1-10 (default 5)' },
      },
    },
  },
  {
    name: 'get_member_activity',
    description:
      "One member's activity on this server: messages in 7 and 30 days, first and last message, their busiest channels and voice channels, writing hours, frequent games and apps, roles, the hours they come online.",
    parameters: {
      type: 'object',
      properties: { member },
      required: ['member'],
    },
  },
  {
    name: 'get_member_discord_profile',
    description:
      'Live Discord profile of a member: display name, roles, when they joined the server, account age, current status and activities.',
    parameters: {
      type: 'object',
      properties: { member },
      required: ['member'],
    },
  },
  {
    name: 'list_channels_and_roles',
    description:
      'Text and voice channels and the roles of this server, with member counts per role.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'save_user_note',
    description:
      'Remember a fact or preference the current user shared about themselves, for later conversations. Use when they ask you to remember, or for a stable preference (name to use, language, interests). Never for other people.',
    parameters: {
      type: 'object',
      properties: {
        note: {
          type: 'string',
          description: 'One short sentence, at most 200 characters',
        },
      },
      required: ['note'],
    },
  },
  {
    name: 'save_server_note',
    description:
      'Remember something about this community or how it wants the bot to behave (inside jokes, rules, preferred style). Only works for members with the Manage Server permission; tell others it was not saved.',
    parameters: {
      type: 'object',
      properties: {
        note: {
          type: 'string',
          description: 'One short sentence, at most 200 characters',
        },
      },
      required: ['note'],
    },
  },
];

export interface ToolContext {
  guildId: string;
  /** The member who asked */
  userId: string;
  /** Whether that member has Manage Server */
  canManage: boolean;
}

type Result = Record<string, unknown>;

@Injectable()
export class AiTools {
  constructor(
    private activity: ActivityService,
    private profiles: GuildProfileService,
    private client: Client,
  ) {}

  async run(
    name: string,
    args: Record<string, unknown>,
    ctx: ToolContext,
  ): Promise<Result> {
    try {
      switch (name) {
        case 'get_server_overview': {
          const d = num(args.days, 7);
          const [overview, perDay, channels, voice, growth] = await Promise.all(
            [
              this.activity.overview(ctx.guildId, d),
              this.activity.daily(ctx.guildId, d),
              this.activity.topChannels(ctx.guildId, d, 5),
              this.activity.voiceChannels(ctx.guildId, d, 5),
              this.activity.memberTrend(ctx.guildId, 30),
            ],
          );
          const joins = growth.reduce((n, r) => n + r.joins, 0);
          const leaves = growth.reduce((n, r) => n + r.leaves, 0);
          return {
            ...overview,
            messagesPerDay: perDay,
            topTextChannels: channels,
            topVoiceChannels: voice,
            memberGrowth: { joins, leaves, net: joins - leaves, days: 30 },
          };
        }
        case 'get_activity_rhythm': {
          const who = args.member
            ? await this.target(ctx, str(args.member))
            : null;
          if (who && 'error' in who) return who;
          return {
            ...(who && { member: who.username }),
            ...(await this.activity.rhythm(
              ctx.guildId,
              num(args.days, 14),
              who?.userId,
            )),
          };
        }
        case 'get_top_members':
          return {
            members: await this.activity.topMembers(
              ctx.guildId,
              num(args.days, 7),
              Math.min(num(args.limit, 5), 10),
            ),
          };
        case 'get_member_activity': {
          const who = await this.target(ctx, str(args.member));
          if ('error' in who) return who;
          const [profile, rhythm, channels, voice] = await Promise.all([
            this.activity.member(ctx.guildId, who.userId),
            this.activity.rhythm(ctx.guildId, 14, who.userId),
            this.activity.topChannels(ctx.guildId, 30, 5, who.userId),
            this.activity.voiceChannels(ctx.guildId, 7, 5, who.userId),
          ]);
          if (!profile) return { error: 'No data about this member yet' };
          return {
            ...profile,
            writingRhythm: rhythm,
            topTextChannels: channels,
            topVoiceChannels: voice,
          };
        }
        case 'get_member_discord_profile': {
          const who = await this.target(ctx, str(args.member));
          if ('error' in who) return who;
          return this.discordProfile(ctx.guildId, who.userId);
        }
        case 'list_channels_and_roles':
          return this.channelsAndRoles(ctx.guildId);
        case 'save_user_note':
          await this.profiles.addUserNote(
            ctx.guildId,
            ctx.userId,
            str(args.note),
          );
          return { saved: true };
        case 'save_server_note':
          if (!ctx.canManage) {
            return {
              saved: false,
              error:
                'Only members with the Manage Server permission can change server notes',
            };
          }
          await this.profiles.addGuildNote(
            ctx.guildId,
            ctx.userId,
            str(args.note),
          );
          return { saved: true };
        default:
          return { error: `Unknown tool ${name}` };
      }
    } catch (error) {
      return { error: `The lookup failed: ${(error as Error).message}` };
    }
  }

  /** Resolves a member and applies the "others need Manage Server" rule. */
  private async target(ctx: ToolContext, query: string) {
    const found = await this.resolve(ctx.guildId, query);
    if (!found)
      return { error: `No member matching "${query}" on this server` };
    if (found.userId !== ctx.userId && !ctx.canManage) {
      return {
        error:
          'Only members with the Manage Server permission can look up other members. The user can ask about themselves.',
      };
    }
    return found;
  }

  private async resolve(guildId: string, query: string) {
    const guild = this.guild(guildId);
    const id = query.match(/\d{15,22}/)?.[0];
    if (guild) {
      const name = query.replace(/^@/, '').trim();
      const member = id
        ? await guild.members.fetch(id).catch(() => null)
        : (guild.members.cache.find((m) =>
            [m.user.username, m.displayName, m.user.globalName]
              .filter(Boolean)
              .some((n) => n!.toLowerCase() === name.toLowerCase()),
          ) ??
          (
            await guild.members
              .fetch({ query: name, limit: 1 })
              .catch(() => null)
          )?.first());
      if (member) return { userId: member.id, username: member.user.username };
    }
    return this.activity.findMember(guildId, query);
  }

  private async discordProfile(
    guildId: string,
    userId: string,
  ): Promise<Result> {
    const guild = this.guild(guildId);
    const member = await guild?.members.fetch(userId).catch(() => null);
    if (!member) return { error: 'The member is not on the server any more' };
    return {
      username: member.user.username,
      displayName: member.displayName,
      bot: member.user.bot,
      accountCreated: member.user.createdAt,
      joinedServer: member.joinedAt,
      roles: member.roles.cache
        .filter((r) => r.name !== '@everyone')
        .sort((a, b) => b.position - a.position)
        .map((r) => r.name),
      status: member.presence?.status ?? 'offline',
      activities: (member.presence?.activities ?? []).map((a) => ({
        name: a.name,
        details: a.details ?? undefined,
        state: a.state ?? undefined,
      })),
    };
  }

  private channelsAndRoles(guildId: string): Result {
    const guild = this.guild(guildId);
    if (!guild) return { error: 'The bot cannot see this server' };
    const channels = [...guild.channels.cache.values()];
    const names = (types: ChannelType[]) =>
      channels.filter((c) => types.includes(c.type)).map((c) => c.name);
    return {
      server: guild.name,
      members: guild.memberCount,
      textChannels: names([
        ChannelType.GuildText,
        ChannelType.GuildAnnouncement,
        ChannelType.GuildForum,
      ]),
      voiceChannels: names([
        ChannelType.GuildVoice,
        ChannelType.GuildStageVoice,
      ]),
      roles: guild.roles.cache
        .filter((r) => r.name !== '@everyone')
        .sort((a, b) => b.position - a.position)
        .map((r) => ({ name: r.name, members: r.members.size })),
    };
  }

  private guild(guildId: string): Guild | undefined {
    return this.client.guilds.cache.get(guildId);
  }
}

/** Arguments come from the model: anything that is not a string counts as empty. */
function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function num(value: unknown, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
