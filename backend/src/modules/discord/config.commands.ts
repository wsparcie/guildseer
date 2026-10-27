import { Injectable } from '@nestjs/common';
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

/** /config: how the bot behaves on this server. Manage Server only. */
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

@ConfigCommand()
@Injectable()
export class ConfigCommands {
  constructor(private profiles: GuildProfileService) {}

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
      .setTitle(en ? 'Sogga settings' : 'Ustawienia Sogga')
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
          name: en
            ? `Server notes (${notes.length})`
            : `Notatki o serwerze (${notes.length})`,
          value: notes.length
            ? notes
                .map((n) => `• ${n.text}`)
                .join('\n')
                .slice(0, 1000)
            : '—',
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
    await this.profiles.update(interaction.guildId!, { language: value });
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
    const profile = await this.profiles.update(interaction.guildId!, {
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
    const profile = await this.profiles.update(interaction.guildId!, {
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
    const profile = await this.profiles.update(guildId, { aiChannelIds: ids });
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
    return interaction.reply({
      content: t(profile.language).notesCleared(count),
      flags: MessageFlags.Ephemeral,
    });
  }
}
