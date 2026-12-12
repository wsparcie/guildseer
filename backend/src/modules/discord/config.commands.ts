import { Injectable, Logger } from '@nestjs/common';
import {
  ChannelType,
  EmbedBuilder,
  GuildChannel,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';
import {
  BooleanOption,
  ChannelOption,
  Context,
  createCommandGroupDecorator,
  IntegerOption,
  Options,
  StringOption,
  Subcommand,
  type SlashCommandContext,
} from 'necord';
import {
  GuildProfileService,
  LANGUAGES,
  TONES,
} from '../ai/guild-profile.service';
import { t } from './messages';
import { NES_BLUE } from './widgets';

const ConfigCommand = createCommandGroupDecorator({
  name: 'config',
  description: 'Bot settings for this server',
  contexts: [InteractionContextType.Guild],
  defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
});

export class LanguageOptions {
  @StringOption({
    name: 'value',
    description: 'Language of the bot',
    required: true,
    choices: LANGUAGES.map((l) => ({
      name: l === 'pl' ? 'polski' : 'English',
      value: l,
    })),
  })
  value!: string;
}

export class ToneOptions {
  @StringOption({
    name: 'value',
    description: 'How the AI talks',
    required: true,
    choices: TONES.map((tone) => ({ name: tone, value: tone })),
  })
  value!: string;
}

export class AiToggleOptions {
  @BooleanOption({
    name: 'enabled',
    description: 'AI commands and mentions on this server',
    required: true,
  })
  enabled!: boolean;
}

export class ChannelOptions {
  @ChannelOption({
    name: 'channel',
    description: 'Channel to add or remove; leave out to answer everywhere',
    channel_types: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
  })
  channel?: GuildChannel;
}

export class ContentOptions {
  @BooleanOption({
    name: 'enabled',
    description: 'Store message text, or only counts',
    required: true,
  })
  enabled!: boolean;
}

export class RetentionOptions {
  @IntegerOption({
    name: 'days',
    description: 'How many days messages are kept (1-365)',
    min_value: 1,
    max_value: 365,
    required: true,
  })
  days!: number;
}

export class NsfwOptions {
  @BooleanOption({
    name: 'skip',
    description: 'Skip age-restricted channels',
    required: true,
  })
  skip!: boolean;
}

@ConfigCommand()
@Injectable()
export class ConfigCommands {
  private readonly logger = new Logger(ConfigCommands.name);

  constructor(private profiles: GuildProfileService) {}

  /** Applies a settings patch and records who changed what (audit trail). */
  private async save(
    interaction: { guildId: string | null; user: { id: string } },
    patch: Parameters<GuildProfileService['update']>[1],
  ) {
    const guildId = interaction.guildId!;
    const profile = await this.profiles.update(guildId, patch);
    this.logger.log(
      `Settings changed in guild ${guildId} by ${interaction.user.id}: ${Object.keys(patch).join(',')}`,
    );
    return profile;
  }

  @Subcommand({
    name: 'show',
    description: 'Current settings and server notes',
  })
  public async onShow(@Context() [interaction]: SlashCommandContext) {
    const guildId = interaction.guildId!;
    const [profile, notes] = await Promise.all([
      this.profiles.get(guildId),
      this.profiles.guildNotes(guildId),
    ]);
    const en = profile.language === 'en';
    const embed = new EmbedBuilder()
      .setColor(NES_BLUE)
      .setTitle(en ? 'Guildseer settings' : 'Ustawienia Guildseer')
      .addFields(
        {
          name: en ? 'Language' : 'Język',
          value: profile.language,
          inline: true,
        },
        { name: en ? 'Tone' : 'Ton', value: profile.tone, inline: true },
        { name: 'AI', value: profile.aiEnabled ? 'on' : 'off', inline: true },
        {
          name: en ? 'Mentions answered in' : 'Odpowiedzi na wzmianki',
          value: profile.aiChannelIds.length
            ? profile.aiChannelIds.map((id) => `<#${id}>`).join(', ')
            : en
              ? 'every channel'
              : 'każdy kanał',
        },
        {
          name: en ? 'Tracking' : 'Śledzenie',
          value: [
            `${en ? 'message content' : 'treść wiadomości'}: ${profile.storeContent ? 'on' : 'off'}`,
            `${en ? 'retention' : 'retencja'}: ${profile.retentionDays} ${en ? 'days' : 'dni'}`,
            `${en ? 'skip NSFW' : 'pomiń NSFW'}: ${profile.skipNsfw ? 'on' : 'off'}`,
            `${en ? 'excluded channels' : 'wykluczone kanały'}: ${profile.excludedChannelIds.length ? profile.excludedChannelIds.map((id) => `<#${id}>`).join(', ') : '-'}`,
          ].join('\n'),
        },
        {
          name: en
            ? `Server notes (${notes.length})`
            : `Notatki o serwerze (${notes.length})`,
          value: notes.length
            ? notes
                .map((n) => `• ${n.text}`)
                .join('\n')
                .slice(0, 1000)
            : '-',
        },
      );
    return interaction.reply({
      embeds: [embed],
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'language',
    description: 'Language of the bot and the AI',
  })
  public async onLanguage(
    @Context() [interaction]: SlashCommandContext,
    @Options() { value }: LanguageOptions,
  ) {
    await this.save(interaction, { language: value });
    return interaction.reply({
      content: t(value).configSaved,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({ name: 'tone', description: 'How the AI talks on this server' })
  public async onTone(
    @Context() [interaction]: SlashCommandContext,
    @Options() { value }: ToneOptions,
  ) {
    const profile = await this.save(interaction, {
      tone: value,
    });
    return interaction.reply({
      content: t(profile.language).configSaved,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'ai',
    description: 'Turn the AI on or off on this server',
  })
  public async onAi(
    @Context() [interaction]: SlashCommandContext,
    @Options() { enabled }: AiToggleOptions,
  ) {
    const profile = await this.save(interaction, {
      aiEnabled: enabled,
    });
    return interaction.reply({
      content: t(profile.language).configSaved,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'channel',
    description: 'Add or remove a channel where the bot answers mentions',
  })
  public async onChannel(
    @Context() [interaction]: SlashCommandContext,
    @Options() { channel }: ChannelOptions,
  ) {
    const guildId = interaction.guildId!;
    const current = await this.profiles.get(guildId);
    const ids = !channel
      ? []
      : current.aiChannelIds.includes(channel.id)
        ? current.aiChannelIds.filter((id) => id !== channel.id)
        : [...current.aiChannelIds, channel.id];
    const profile = await this.save(interaction, { aiChannelIds: ids });
    return interaction.reply({
      content: t(profile.language).configSaved,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'forget-notes',
    description: 'Delete what the AI learned about this server',
  })
  public async onForgetNotes(@Context() [interaction]: SlashCommandContext) {
    const guildId = interaction.guildId!;
    const [count, profile] = await Promise.all([
      this.profiles.clearGuildNotes(guildId),
      this.profiles.get(guildId),
    ]);
    this.logger.log(
      `Server notes cleared in guild ${guildId} by ${interaction.user.id} (${count})`,
    );
    return interaction.reply({
      content: t(profile.language).notesCleared(count),
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'content',
    description: 'Store message text, or only counts',
  })
  public async onContent(
    @Context() [interaction]: SlashCommandContext,
    @Options() { enabled }: ContentOptions,
  ) {
    const profile = await this.save(interaction, {
      storeContent: enabled,
    });
    return interaction.reply({
      content: t(profile.language).configSaved,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'retention',
    description: 'How many days messages are kept (1-365)',
  })
  public async onRetention(
    @Context() [interaction]: SlashCommandContext,
    @Options() { days }: RetentionOptions,
  ) {
    const profile = await this.save(interaction, {
      retentionDays: days,
    });
    return interaction.reply({
      content: t(profile.language).configSaved,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'nsfw',
    description: 'Skip age-restricted channels',
  })
  public async onNsfw(
    @Context() [interaction]: SlashCommandContext,
    @Options() { skip }: NsfwOptions,
  ) {
    const profile = await this.save(interaction, {
      skipNsfw: skip,
    });
    return interaction.reply({
      content: t(profile.language).configSaved,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'track-channel',
    description: 'Exclude or include a channel from tracking',
  })
  public async onTrackChannel(
    @Context() [interaction]: SlashCommandContext,
    @Options() { channel }: ChannelOptions,
  ) {
    const guildId = interaction.guildId!;
    const current = await this.profiles.get(guildId);
    const ids = !channel
      ? []
      : current.excludedChannelIds.includes(channel.id)
        ? current.excludedChannelIds.filter((id) => id !== channel.id)
        : [...current.excludedChannelIds, channel.id];
    const profile = await this.save(interaction, {
      excludedChannelIds: ids,
    });
    return interaction.reply({
      content: t(profile.language).configSaved,
      flags: MessageFlags.Ephemeral,
    });
  }
}
