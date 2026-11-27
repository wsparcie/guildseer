import { Injectable } from '@nestjs/common';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';
import {
  Button,
  Context,
  SlashCommand,
  type ButtonContext,
  type SlashCommandContext,
} from 'necord';
import { GuildProfile } from '@prisma/client';
import { GuildProfileService } from '../ai/guild-profile.service';
import { t } from './messages';
import { NES_BLUE } from './widgets';

/**
 * /setup: a small interactive panel (buttons) to set the common options for a new
 * server without remembering the /config subcommands. Manage Server only.
 */
@Injectable()
export class SetupCommands {
  constructor(private profiles: GuildProfileService) {}

  @SlashCommand({
    name: 'setup',
    description: 'Guided setup: language, AI, content and retention',
    contexts: [InteractionContextType.Guild],
    defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
  })
  public async onSetup(@Context() [interaction]: SlashCommandContext) {
    const guildId = interaction.guildId;
    if (!guildId) {
      return interaction.reply({
        content: t('pl').serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    }
    return interaction.reply({
      ...this.render(await this.profiles.get(guildId)),
      flags: MessageFlags.Ephemeral,
    });
  }

  @Button('setup_lang_pl')
  onLangPl(@Context() [i]: ButtonContext) {
    return this.apply(i, { language: 'pl' });
  }

  @Button('setup_lang_en')
  onLangEn(@Context() [i]: ButtonContext) {
    return this.apply(i, { language: 'en' });
  }

  @Button('setup_ai_on')
  onAiOn(@Context() [i]: ButtonContext) {
    return this.apply(i, { aiEnabled: true });
  }

  @Button('setup_ai_off')
  onAiOff(@Context() [i]: ButtonContext) {
    return this.apply(i, { aiEnabled: false });
  }

  @Button('setup_content_on')
  onContentOn(@Context() [i]: ButtonContext) {
    return this.apply(i, { storeContent: true });
  }

  @Button('setup_content_off')
  onContentOff(@Context() [i]: ButtonContext) {
    return this.apply(i, { storeContent: false });
  }

  @Button('setup_retention_7')
  onRetention7(@Context() [i]: ButtonContext) {
    return this.apply(i, { retentionDays: 7 });
  }

  @Button('setup_retention_30')
  onRetention30(@Context() [i]: ButtonContext) {
    return this.apply(i, { retentionDays: 30 });
  }

  @Button('setup_retention_90')
  onRetention90(@Context() [i]: ButtonContext) {
    return this.apply(i, { retentionDays: 90 });
  }

  @Button('setup_privacy')
  async onPrivacy(@Context() [i]: ButtonContext) {
    const lang = i.guildId
      ? (await this.profiles.get(i.guildId)).language
      : 'pl';
    return i.reply({
      content: t(lang).privacy,
      flags: MessageFlags.Ephemeral,
    });
  }

  private async apply(
    interaction: ButtonInteraction,
    patch: Parameters<GuildProfileService['update']>[1],
  ) {
    if (!interaction.guildId) {
      return interaction.reply({
        content: t('pl').serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    }
    const profile = await this.profiles.update(interaction.guildId, patch);
    return interaction.update(this.render(profile));
  }

  private render(profile: GuildProfile) {
    const en = profile.language === 'en';
    const lines = [
      `${en ? 'Language' : 'Język'}: **${profile.language}**`,
      `AI: **${profile.aiEnabled ? 'on' : 'off'}**`,
      `${en ? 'Message content' : 'Treść wiadomości'}: **${
        profile.storeContent
          ? en
            ? 'stored'
            : 'zapisywana'
          : en
            ? 'counts only'
            : 'tylko liczby'
      }**`,
      `${en ? 'Retention' : 'Retencja'}: **${profile.retentionDays} ${en ? 'days' : 'dni'}**`,
      `${en ? 'Excluded channels' : 'Wykluczone kanały'}: **${profile.excludedChannelIds.length}**`,
    ];
    const embed = new EmbedBuilder()
      .setColor(NES_BLUE)
      .setTitle(en ? 'Server setup' : 'Konfiguracja serwera')
      .setDescription(
        lines.join('\n') +
          '\n\n' +
          (en
            ? 'Pick the options below, or use /config for channels and notes. /privacy explains what is stored.'
            : 'Wybierz opcje poniżej albo użyj /config dla kanałów i notatek. /privacy wyjaśnia, co jest przechowywane.'),
      );
    return { embeds: [embed], components: this.components(profile) };
  }

  private components(profile: GuildProfile) {
    const style = (on: boolean) =>
      on ? ButtonStyle.Primary : ButtonStyle.Secondary;
    const lang = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('setup_lang_pl')
        .setLabel('Polski')
        .setStyle(style(profile.language === 'pl')),
      new ButtonBuilder()
        .setCustomId('setup_lang_en')
        .setLabel('English')
        .setStyle(style(profile.language === 'en')),
    );
    const ai = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('setup_ai_on')
        .setLabel('AI on')
        .setStyle(style(profile.aiEnabled)),
      new ButtonBuilder()
        .setCustomId('setup_ai_off')
        .setLabel('AI off')
        .setStyle(style(!profile.aiEnabled)),
      new ButtonBuilder()
        .setCustomId('setup_content_on')
        .setLabel('Store text')
        .setStyle(style(profile.storeContent)),
      new ButtonBuilder()
        .setCustomId('setup_content_off')
        .setLabel('Counts only')
        .setStyle(style(!profile.storeContent)),
    );
    const retention = new ActionRowBuilder<ButtonBuilder>().addComponents(
      ...[7, 30, 90].map((days) =>
        new ButtonBuilder()
          .setCustomId(`setup_retention_${days}`)
          .setLabel(`${days}d`)
          .setStyle(style(profile.retentionDays === days)),
      ),
    );
    const extras = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('setup_privacy')
        .setLabel('Privacy')
        .setStyle(ButtonStyle.Secondary),
    );
    return [lang, ai, retention, extras];
  }
}
