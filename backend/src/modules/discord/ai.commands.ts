import { Injectable, Logger } from '@nestjs/common';
import {
  ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  User,
} from 'discord.js';
import {
  BooleanOption,
  Context,
  Options,
  SlashCommand,
  type SlashCommandContext,
  StringOption,
  UserOption,
} from 'necord';
import { AiRateLimitError, AiService } from '../ai/ai.service';
import { AiMemoryService } from '../ai/ai-memory.service';
import { GuildProfileService } from '../ai/guild-profile.service';
import { splitMessage, t } from './messages';

export class AskOptions {
  @StringOption({
    name: 'question',
    description: 'Your question',
    required: true,
    max_length: 1500,
  })
  question!: string;

  @BooleanOption({ name: 'private', description: 'Only you see the answer' })
  private?: boolean;
}

export class SummaryOptions {
  @UserOption({
    name: 'member',
    description: 'A member instead of the whole server',
  })
  member?: User;
}

/** README's AI features: /ask with memory, /summary, /forget. Gemini behind AiService. */
@Injectable()
export class AiCommands {
  private readonly logger = new Logger(AiCommands.name);

  constructor(
    private ai: AiService,
    private memory: AiMemoryService,
    private profiles: GuildProfileService,
  ) {}

  @SlashCommand({
    name: 'ask',
    description: 'Ask the AI about this server or anything else',
    contexts: [InteractionContextType.Guild],
  })
  public async onAsk(
    @Context() [interaction]: SlashCommandContext,
    @Options() { question, private: hidden }: AskOptions,
  ) {
    const guildId = interaction.guildId;
    const profile = guildId ? await this.profiles.get(guildId) : null;
    const L = t(profile?.language ?? 'pl');
    if (!guildId || !profile) {
      return interaction.reply({
        content: L.serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    }
    if (!this.ai.enabled)
      return interaction.reply({
        content: L.aiOff,
        flags: MessageFlags.Ephemeral,
      });
    if (!profile.aiEnabled)
      return interaction.reply({
        content: L.aiDisabledHere,
        flags: MessageFlags.Ephemeral,
      });

    // The model can take longer than the 3 s Discord waits for a first reply.
    await interaction.deferReply(
      hidden ? { flags: MessageFlags.Ephemeral } : {},
    );
    try {
      const answer = await this.ai.ask({
        guildId,
        guildName: interaction.guild?.name ?? 'Discord',
        userId: interaction.user.id,
        username: interaction.user.username,
        botName: interaction.client.user.username,
        canManage: !!interaction.memberPermissions?.has(
          PermissionFlagsBits.ManageGuild,
        ),
        question,
      });
      return this.send(
        interaction,
        `> ${question.slice(0, 300)}\n\n${answer}`,
        !!hidden,
      );
    } catch (error) {
      return interaction.editReply(
        error instanceof AiRateLimitError ? L.aiBusy : L.aiFailed,
      );
    }
  }

  @SlashCommand({
    name: 'summary',
    description: 'AI summary of activity: schedules, activities, behaviour',
    contexts: [InteractionContextType.Guild],
  })
  public async onSummary(
    @Context() [interaction]: SlashCommandContext,
    @Options() { member }: SummaryOptions,
  ) {
    const guildId = interaction.guildId;
    const profile = guildId ? await this.profiles.get(guildId) : null;
    const L = t(profile?.language ?? 'pl');
    if (!guildId || !profile) {
      return interaction.reply({
        content: L.serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    }
    if (!this.ai.enabled)
      return interaction.reply({
        content: L.aiOff,
        flags: MessageFlags.Ephemeral,
      });
    if (!profile.aiEnabled)
      return interaction.reply({
        content: L.aiDisabledHere,
        flags: MessageFlags.Ephemeral,
      });
    // Same rule as /activity: another member's summary needs Manage Server.
    if (
      member &&
      member.id !== interaction.user.id &&
      !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)
    ) {
      return interaction.reply({
        content: L.othersNeedManage,
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const text = await this.ai.summarize({
        guildId,
        guildName: interaction.guild?.name ?? 'Discord',
        userId: member?.id,
        requesterId: interaction.user.id,
      });
      const title = member
        ? `**${member.username}**`
        : `**${interaction.guild?.name ?? ''}**`;
      return this.send(interaction, `${title}\n\n${text}`, true);
    } catch (error) {
      return interaction.editReply(
        error instanceof AiRateLimitError ? L.aiBusy : L.aiFailed,
      );
    }
  }

  @SlashCommand({
    name: 'forget',
    description: 'The AI forgets your conversation and notes on this server',
    contexts: [InteractionContextType.Guild],
  })
  public async onForget(@Context() [interaction]: SlashCommandContext) {
    const guildId = interaction.guildId;
    const L = t(guildId ? (await this.profiles.get(guildId)).language : 'pl');
    if (!guildId)
      return interaction.reply({
        content: L.serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    const { messages, notes } = await this.memory.forget(
      guildId,
      interaction.user.id,
    );
    return interaction.reply({
      content: L.forgotten(messages, notes),
      flags: MessageFlags.Ephemeral,
    });
  }

  /** The first part replaces the "thinking" placeholder; longer answers continue below. */
  private async send(
    interaction: ChatInputCommandInteraction,
    text: string,
    hidden: boolean,
  ) {
    const [first, ...rest] = splitMessage(text);
    await interaction.editReply({
      content: first,
      allowedMentions: { parse: [] },
    });
    for (const part of rest) {
      await interaction.followUp({
        content: part,
        allowedMentions: { parse: [] },
        ...(hidden && { flags: MessageFlags.Ephemeral }),
      });
    }
  }
}
