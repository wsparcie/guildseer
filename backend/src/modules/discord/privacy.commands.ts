import { Injectable } from '@nestjs/common';
import { InteractionContextType, MessageFlags } from 'discord.js';
import { Context, SlashCommand, type SlashCommandContext } from 'necord';
import { GuildProfileService } from '../ai/guild-profile.service';
import { PrivacyService } from '../database/privacy.service';
import { t } from './messages';

/**
 * Privacy: /privacy explains what is stored and for how long; /forget-me deletes the
 * member's data on this server and stops tracking them.
 */
@Injectable()
export class PrivacyCommands {
  constructor(
    private privacy: PrivacyService,
    private profiles: GuildProfileService,
  ) {}

  @SlashCommand({
    name: 'privacy',
    description: 'What Sogga stores about you and for how long',
    contexts: [InteractionContextType.Guild],
  })
  public async onPrivacy(@Context() [interaction]: SlashCommandContext) {
    const lang = interaction.guildId
      ? (await this.profiles.get(interaction.guildId)).language
      : 'pl';
    return interaction.reply({
      content: t(lang).privacy,
      flags: MessageFlags.Ephemeral,
    });
  }

  @SlashCommand({
    name: 'forget-me',
    description: 'Delete your data on this server and stop being tracked',
    contexts: [InteractionContextType.Guild],
  })
  public async onForgetMe(@Context() [interaction]: SlashCommandContext) {
    const guildId = interaction.guildId;
    const lang = guildId ? (await this.profiles.get(guildId)).language : 'pl';
    if (!guildId) {
      return interaction.reply({
        content: t(lang).serverOnly,
        flags: MessageFlags.Ephemeral,
      });
    }

    const counts = await this.privacy.forgetMe(guildId, interaction.user.id);
    return interaction.reply({
      content: t(lang).forgetMeDone(
        counts.messages,
        counts.voiceStates,
        counts.notes,
        counts.aiMessages,
      ),
      flags: MessageFlags.Ephemeral,
    });
  }
}
