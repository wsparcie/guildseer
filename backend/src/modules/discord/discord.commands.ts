import { Injectable } from '@nestjs/common';
import {
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  User,
} from 'discord.js';
import {
  BooleanOption,
  Context,
  IntegerOption,
  Options,
  SlashCommand,
  type SlashCommandContext,
  UserOption,
} from 'necord';
import { ActivityService } from '../analytics/activity.service';
import { GuildProfileService } from '../ai/guild-profile.service';
import { RedisService } from '../database/redis.service';
import { NES_BLUE, sparkline, statsEmbed, topEmbed } from './widgets';
import { t, uptime } from './messages';

export class ActivityOptions {
  @UserOption({
    name: 'member',
    description: 'Member to look up',
    required: true,
  })
  member!: User; // filled in by Necord from the interaction options
}

export class StatsOptions {
  @IntegerOption({
    name: 'days',
    description: 'Period in days (1-15, default 7)',
    min_value: 1,
    max_value: 15,
  })
  days?: number;

  @BooleanOption({
    name: 'public',
    description: 'Post the widget in the channel for everyone',
  })
  public?: boolean;
}

export class TopOptions {
  @IntegerOption({
    name: 'days',
    description: 'Period in days (1-30, default 7)',
    min_value: 1,
    max_value: 30,
  })
  days?: number;
}

/** Discord `<t:...:R>` timestamp, rendered as "5 minutes ago" in the client. */
function relative(date: Date): string {
  return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}

const COMMANDS: [string, string, string][] = [
  // command, Polish, English
  ['/help', 'ta lista', 'this list'],
  ['/ping', 'czy bot działa, opóźnienia', 'is the bot up, latencies'],
  [
    '/stats [days] [public]',
    'widget z aktywnością serwera',
    'server activity widget',
  ],
  ['/top [days]', 'ranking najaktywniejszych', 'most active members'],
  [
    '/activity member',
    'aktywność członka (Zarządzanie serwerem)',
    "a member's activity (Manage Server)",
  ],
  [
    '/ask question',
    'zapytaj AI o serwer albo o cokolwiek',
    'ask the AI about the server or anything',
  ],
  [
    '@Sogga …',
    'to samo przez wzmiankę na kanale',
    'the same by mentioning the bot',
  ],
  [
    '/summary [member]',
    'opisowe podsumowanie AI serwera lub członka',
    'AI summary of the server or a member',
  ],
  [
    '/forget',
    'AI zapomina Twoją rozmowę i notatki',
    'the AI forgets your conversation and notes',
  ],
  [
    '/privacy',
    'co bot o Tobie przechowuje i jak długo',
    'what the bot stores about you and for how long',
  ],
  [
    '/forget-me',
    'usuń swoje dane na tym serwerze',
    'delete your data on this server',
  ],
  [
    '/config …',
    'język, ton, AI, kanały, notatki (Zarządzanie serwerem)',
    'language, tone, AI, channels, notes (Manage Server)',
  ],
  [
    '/setup',
    'kreator konfiguracji serwera (Zarządzanie serwerem)',
    'guided server setup (Manage Server)',
  ],
];

/**
 * Basic slash commands. Replies are ephemeral (only the person who ran the command sees
 * them) unless asked otherwise, and no command shows message contents.
 */
@Injectable()
export class DiscordCommands {
  private readonly startedAt = Date.now();

  constructor(
    private activity: ActivityService,
    private profiles: GuildProfileService,
    private redis: RedisService,
  ) {}

  private async lang(guildId: string | null) {
    return guildId ? (await this.profiles.get(guildId)).language : 'pl';
  }

  @SlashCommand({ name: 'ping', description: 'Check that the bot is online' })
  public async onPing(@Context() [interaction]: SlashCommandContext) {
    const [db, redis, lang] = await Promise.all([
      this.activity.databaseLatency().catch(() => -1),
      this.redis.ping().catch(() => -1),
      this.lang(interaction.guildId),
    ]);
    return interaction.reply({
      content: t(lang).pong(
        interaction.client.ws.ping,
        Date.now() - interaction.createdTimestamp,
        db,
        redis,
        uptime((Date.now() - this.startedAt) / 1000),
      ),
      flags: MessageFlags.Ephemeral,
    });
  }

  @SlashCommand({ name: 'help', description: 'What the bot can do' })
  public async onHelp(@Context() [interaction]: SlashCommandContext) {
    const en = (await this.lang(interaction.guildId)) === 'en';
    const embed = new EmbedBuilder()
      .setColor(NES_BLUE)
      .setTitle(en ? 'Sogga: commands' : 'Sogga: komendy')
      .setDescription(
        COMMANDS.map(([cmd, pl, eng]) => `**${cmd}**: ${en ? eng : pl}`).join(
          '\n',
        ),
      )
      .setFooter({
        text: en
          ? 'Sogga tracks server activity (no message contents in replies). Dashboard: sogga.wsparcie.dev'
          : 'Sogga śledzi aktywność serwera (bez treści wiadomości w odpowiedziach). Dashboard: sogga.wsparcie.dev',
      });
    return interaction.reply({
      embeds: [embed],
      flags: MessageFlags.Ephemeral,
    });
  }

  @SlashCommand({
    name: 'stats',
    description: 'Activity widget: messages, hours, channels, voice',
    contexts: [InteractionContextType.Guild],
  })
  public async onStats(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: StatsOptions,
  ) {
    const guildId = interaction.guildId;
    const lang = await this.lang(guildId);
    if (!guildId) {
      return interaction.reply({
        content: t(lang).serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    }

    const days = options?.days ?? 7;
    const [overview, daily, rhythm, channels, voice] = await Promise.all([
      this.activity.overview(guildId, days),
      this.activity.daily(guildId, days),
      this.activity.rhythm(guildId, days),
      this.activity.topChannels(guildId, days, 5),
      this.activity.voiceChannels(guildId, days, 5),
    ]);
    const embed = statsEmbed({
      lang: lang as 'pl' | 'en',
      guildName: interaction.guild?.name ?? 'Server',
      iconUrl: interaction.guild?.iconURL(),
      overview,
      daily,
      byHour: rhythm.byHour,
      channels,
      voice,
    });
    return interaction.reply({
      embeds: [embed],
      ...(options?.public ? {} : { flags: MessageFlags.Ephemeral }),
    });
  }

  @SlashCommand({
    name: 'top',
    description: 'Most active members by messages',
    contexts: [InteractionContextType.Guild],
  })
  public async onTop(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: TopOptions,
  ) {
    const guildId = interaction.guildId;
    const lang = await this.lang(guildId);
    if (!guildId) {
      return interaction.reply({
        content: t(lang).serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    }
    const days = options?.days ?? 7;
    const members = await this.activity.topMembers(guildId, days, 10);
    return interaction.reply({
      embeds: [
        topEmbed(
          lang as 'pl' | 'en',
          interaction.guild?.name ?? 'Server',
          days,
          members,
        ),
      ],
      // Mentions in the embed render as names without pinging anyone
      allowedMentions: { parse: [] },
      flags: MessageFlags.Ephemeral,
    });
  }

  @SlashCommand({
    name: 'activity',
    description: "A member's activity on this server over the last 7 days",
    contexts: [InteractionContextType.Guild],
    defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
  })
  public async onActivity(
    @Context() [interaction]: SlashCommandContext,
    @Options() { member }: ActivityOptions,
  ) {
    const guildId = interaction.guildId;
    const lang = await this.lang(guildId);
    if (!guildId) {
      return interaction.reply({
        content: t(lang).serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    }

    const [profile, daily, rhythm, channels] = await Promise.all([
      this.activity.member(guildId, member.id),
      this.activity.daily(guildId, 7, member.id),
      this.activity.rhythm(guildId, 14, member.id),
      this.activity.topChannels(guildId, 30, 3, member.id),
    ]);
    if (!profile) {
      return interaction.reply({
        content:
          lang === 'en'
            ? `No data about ${member.username} yet.`
            : `Brak danych o ${member.username}.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const en = lang === 'en';
    const embed = new EmbedBuilder()
      .setColor(NES_BLUE)
      .setTitle(`${member.username}`)
      .setThumbnail(member.displayAvatarURL())
      .addFields(
        { name: en ? 'Status' : 'Status', value: profile.status, inline: true },
        {
          name: en ? 'Messages 7 / 30 days' : 'Wiadomości 7 / 30 dni',
          value: `${profile.messagesLast7Days} / ${profile.messagesLast30Days}`,
          inline: true,
        },
        {
          name: en ? 'Last message' : 'Ostatnia wiadomość',
          value: profile.lastMessage ? relative(profile.lastMessage) : '—',
          inline: true,
        },
        {
          name: en ? 'Per day (7 days)' : 'Dziennie (7 dni)',
          value: '```\n' + sparkline(daily.map((d) => d.count)) + '\n```',
          inline: true,
        },
        {
          name: en ? 'By hour (14 days)' : 'Wg godziny (14 dni)',
          value: '```\n' + sparkline(rhythm.byHour) + '\n```',
          inline: true,
        },
        {
          name: en ? 'Channels' : 'Kanały',
          value: channels.length
            ? channels.map((c) => `#${c.name}: ${c.count}`).join('\n')
            : '—',
        },
        {
          name: en
            ? 'Frequent activities (14 days)'
            : 'Częste aktywności (14 dni)',
          value: profile.frequentActivities.length
            ? profile.frequentActivities
                .slice(0, 5)
                .map((a) => `${a.name} (${a.times}×)`)
                .join(', ')
            : '—',
        },
      );
    return interaction.reply({
      embeds: [embed],
      flags: MessageFlags.Ephemeral,
    });
  }
}
