import { Injectable } from '@nestjs/common';
import {
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  User,
} from 'discord.js';
import {
  Context,
  Options,
  SlashCommand,
  type SlashCommandContext,
  UserOption,
} from 'necord';
import { PrismaService } from '../database/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;

export class ActivityOptions {
  @UserOption({
    name: 'member',
    description: 'Member to look up',
    required: true,
  })
  member!: User; // filled in by Necord from the interaction options
}

/** Discord `<t:...:R>` timestamp, rendered as "5 minutes ago" in the client. */
function relative(date: Date): string {
  return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}

/**
 * Slash commands. Every reply is ephemeral (only the person who ran the command sees
 * it), and no command shows message contents.
 */
@Injectable()
export class DiscordCommands {
  constructor(private prisma: PrismaService) {}

  @SlashCommand({ name: 'ping', description: 'Check that the bot is online' })
  public async onPing(@Context() [interaction]: SlashCommandContext) {
    return interaction.reply({
      content: `Pong! Gateway latency: ${interaction.client.ws.ping} ms`,
      flags: MessageFlags.Ephemeral,
    });
  }

  @SlashCommand({
    name: 'stats',
    description: 'Activity on this server over the last 7 days',
    contexts: [InteractionContextType.Guild],
  })
  public async onStats(@Context() [interaction]: SlashCommandContext) {
    const guildId = interaction.guildId;
    if (!guildId) {
      return interaction.reply({
        content: 'Use this command on a server.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const now = Date.now();
    const lastDay = { gte: new Date(now - DAY_MS) };
    const lastWeek = { gte: new Date(now - 7 * DAY_MS) };
    const [members, messagesDay, messagesWeek, voiceJoins, channels] =
      await Promise.all([
        this.prisma.userGuild.count({ where: { guildId } }),
        this.prisma.message.count({ where: { guildId, timestamp: lastDay } }),
        this.prisma.message.count({ where: { guildId, timestamp: lastWeek } }),
        this.prisma.voiceState.count({
          where: { guildId, isActive: true, timestamp: lastWeek },
        }),
        this.prisma.message.groupBy({
          by: ['channelId'],
          where: { guildId, timestamp: lastWeek },
          _count: { _all: true },
          orderBy: { _count: { channelId: 'desc' } },
          take: 5,
        }),
      ]);

    const top = channels.length
      ? channels
          .map((c, i) => `${i + 1}. <#${c.channelId}>: ${c._count._all}`)
          .join('\n')
      : 'no messages yet';
    return interaction.reply({
      content: [
        `**${interaction.guild?.name ?? 'This server'}**: last 7 days`,
        `Members tracked: ${members}`,
        `Messages: ${messagesWeek} (last 24 h: ${messagesDay})`,
        `Voice channel joins: ${voiceJoins}`,
        `Most active channels:\n${top}`,
      ].join('\n'),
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
    if (!guildId) {
      return interaction.reply({
        content: 'Use this command on a server.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const where = { guildId, userId: member.id };
    const [user, messagesWeek, lastMessage, lastVoice] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: member.id } }),
      this.prisma.message.count({
        where: {
          ...where,
          timestamp: { gte: new Date(Date.now() - 7 * DAY_MS) },
        },
      }),
      this.prisma.message.findFirst({
        where,
        orderBy: { timestamp: 'desc' },
        select: { timestamp: true, channelId: true },
      }),
      this.prisma.voiceState.findFirst({
        where: { ...where, isActive: true },
        orderBy: { timestamp: 'desc' },
        select: { timestamp: true, channelName: true },
      }),
    ]);

    if (!user) {
      return interaction.reply({
        content: `No data about ${member.username} yet.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const status =
      (user.status as { value?: string } | null)?.value ?? 'unknown';
    return interaction.reply({
      content: [
        `**${member.username}**: last 7 days`,
        `Status: ${status}`,
        `Messages: ${messagesWeek}`,
        `Last message: ${lastMessage ? `${relative(lastMessage.timestamp)} in <#${lastMessage.channelId}>` : 'none'}`,
        `Last voice channel: ${lastVoice ? `${lastVoice.channelName ?? 'unknown'} ${relative(lastVoice.timestamp)}` : 'none'}`,
      ].join('\n'),
      flags: MessageFlags.Ephemeral,
    });
  }
}
