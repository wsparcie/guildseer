import { Injectable } from '@nestjs/common';
import { Message, PermissionFlagsBits } from 'discord.js';
import { Context, On } from 'necord';
import { AiRateLimitError, AiService } from '../ai/ai.service';
import { GuildProfileService } from '../ai/guild-profile.service';
import { splitMessage, t } from './messages';

/** "@Sogga …" in a channel: the same AI as /ask, answered as a reply in the channel. */
@Injectable()
export class AiListener {
  constructor(
    private ai: AiService,
    private profiles: GuildProfileService,
  ) {}

  @On('messageCreate')
  public async onMessage(@Context() [message]: [Message]) {
    const me = message.client.user;
    if (
      message.author.bot ||
      !message.guild ||
      !me ||
      !message.mentions.users.has(me.id)
    )
      return;
    // @everyone is not a question for the bot. A reply to one of its answers mentions it,
    // so replying continues the conversation.
    if (message.mentions.everyone) return;

    const profile = await this.profiles.get(message.guild.id);
    if (!this.ai.enabled || !profile.aiEnabled) return;
    if (!this.profiles.allowsChannel(profile, message.channelId)) return;

    const L = t(profile.language);
    const question = message.content
      .replace(new RegExp(`<@!?${me.id}>`, 'g'), '')
      .trim();
    if (!question) {
      await message.reply({
        content: L.mentionHint,
        allowedMentions: { repliedUser: false },
      });
      return;
    }

    if ('sendTyping' in message.channel)
      await message.channel.sendTyping().catch(() => undefined);
    let text: string;
    try {
      text = await this.ai.ask({
        guildId: message.guild.id,
        guildName: message.guild.name,
        userId: message.author.id,
        username: message.author.username,
        botName: me.username,
        canManage: !!message.member?.permissions.has(
          PermissionFlagsBits.ManageGuild,
        ),
        question: question.slice(0, 1500),
      });
    } catch (error) {
      text = error instanceof AiRateLimitError ? L.aiBusy : L.aiFailed;
    }

    const [first, ...rest] = splitMessage(text);
    const reply = await message.reply({
      content: first,
      allowedMentions: { parse: [], repliedUser: false },
    });
    for (const part of rest) {
      await reply.reply({
        content: part,
        allowedMentions: { parse: [], repliedUser: false },
      });
    }
  }
}
