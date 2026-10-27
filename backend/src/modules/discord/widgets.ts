import { EmbedBuilder } from 'discord.js';
import type {
  ChannelCount,
  MemberCount,
  VoiceChannelCount,
} from '../analytics/activity.service';
import type { Language } from '../ai/guild-profile.service';
import { t } from './messages';

/*
 * Text charts for embeds (README: "widget ze statystykami"). Discord renders them as is,
 * no images or chart service needed.
 */

export const NES_BLUE = 0x209cee;
const BLOCKS = '▁▂▃▄▅▆▇█';

/** "▁▃▇█▂" — one character per value, scaled to the largest. */
export function sparkline(values: number[]): string {
  const max = Math.max(...values, 0);
  if (max === 0) return BLOCKS[0].repeat(values.length);
  return values
    .map(
      (v) =>
        BLOCKS[
          Math.min(
            BLOCKS.length - 1,
            Math.round((v / max) * (BLOCKS.length - 1)),
          )
        ],
    )
    .join('');
}

/** "██████░░░░" — a bar of `width` cells for value/max. */
export function bar(value: number, max: number, width = 10): string {
  const filled = max > 0 ? Math.round((value / max) * width) : 0;
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

/** Change against the previous period: "+12%" or "−5%" */
export function trend(current: number, previous: number): string {
  if (previous === 0) return current > 0 ? '+∞' : '±0%';
  const change = Math.round(((current - previous) / previous) * 100);
  return `${change > 0 ? '+' : change < 0 ? '−' : '±'}${Math.abs(change)}%`;
}

const code = (text: string) => '```\n' + text + '\n```';

export function statsEmbed(p: {
  lang: Language;
  guildName: string;
  iconUrl?: string | null;
  overview: {
    days: number;
    members: number;
    messages: number;
    messagesPreviousPeriod: number;
    activeMembers: number;
    voiceJoins: number;
    voiceMembers: number;
  };
  daily: { day: string; count: number }[];
  byHour: number[];
  channels: ChannelCount[];
  voice: VoiceChannelCount[];
}): EmbedBuilder {
  const { lang, overview: o } = p;
  const L = t(lang);
  const topChannel = Math.max(...p.channels.map((c) => c.count), 0);
  const topVoice = Math.max(...p.voice.map((c) => c.joins), 0);

  const embed = new EmbedBuilder()
    .setColor(NES_BLUE)
    .setTitle(L.statsTitle(p.guildName, o.days))
    .addFields(
      { name: L.members, value: `**${o.members}**`, inline: true },
      { name: L.activeMembers, value: `**${o.activeMembers}**`, inline: true },
      {
        name: L.messages,
        value: `**${o.messages}** (${trend(o.messages, o.messagesPreviousPeriod)})`,
        inline: true,
      },
      {
        name: L.perDay,
        value: code(
          `${sparkline(p.daily.map((d) => d.count))}  max ${Math.max(...p.daily.map((d) => d.count), 0)}`,
        ),
      },
      {
        name: L.byHour,
        value: code(`${sparkline(p.byHour)}\n0     6     12    18   23`),
      },
      {
        name: L.textChannels,
        value: p.channels.length
          ? code(
              p.channels
                .map(
                  (c) =>
                    `${bar(c.count, topChannel)} ${String(c.count).padStart(5)} #${c.name}`,
                )
                .join('\n'),
            )
          : L.none,
      },
      {
        name: L.voiceChannels(o.voiceJoins, o.voiceMembers),
        value: p.voice.length
          ? code(
              p.voice
                .map(
                  (c) =>
                    `${bar(c.joins, topVoice)} ${String(c.joins).padStart(5)} ${c.name ?? c.channelId}`,
                )
                .join('\n'),
            )
          : L.none,
      },
    )
    .setFooter({ text: L.statsFooter })
    .setTimestamp(new Date());
  if (p.iconUrl) embed.setThumbnail(p.iconUrl);
  return embed;
}

export function topEmbed(
  lang: Language,
  guildName: string,
  days: number,
  members: MemberCount[],
): EmbedBuilder {
  const L = t(lang);
  const max = members[0]?.messages ?? 0;
  const medals = ['🥇', '🥈', '🥉'];
  return new EmbedBuilder()
    .setColor(NES_BLUE)
    .setTitle(L.topTitle(guildName, days))
    .setDescription(
      members.length
        ? members
            .map(
              (m, i) =>
                `${medals[i] ?? `\`${String(i + 1).padStart(2)}.\``} <@${m.userId}> \`${bar(m.messages, max, 8)}\` **${m.messages}**`,
            )
            .join('\n')
        : L.none,
    );
}
