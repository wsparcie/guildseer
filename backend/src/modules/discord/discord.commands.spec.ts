import { MessageFlags } from 'discord.js';
import { developmentGuilds } from '../../config/discord.config';
import { DiscordCommands } from './discord.commands';
import { bar, sparkline, trend } from './widgets';
import { splitMessage, uptime } from './messages';

describe('DiscordCommands', () => {
  let commands: DiscordCommands;
  let activity: any;
  let profiles: any;
  let redis: any;
  let interaction: any;

  beforeEach(() => {
    activity = {
      databaseLatency: jest.fn().mockResolvedValue(3),
      overview: jest.fn().mockResolvedValue({
        days: 7,
        members: 14,
        messages: 120,
        messagesPreviousPeriod: 100,
        activeMembers: 6,
        voiceJoins: 9,
        voiceMembers: 4,
      }),
      daily: jest.fn().mockResolvedValue([
        { day: '2026-10-26', count: 0 },
        { day: '2026-10-27', count: 7 },
      ]),
      rhythm: jest
        .fn()
        .mockResolvedValue({
          days: 7,
          byHour: new Array(24).fill(1),
          byWeekday: new Array(7).fill(0),
        }),
      topChannels: jest
        .fn()
        .mockResolvedValue([{ channelId: 'c1', name: 'general', count: 80 }]),
      voiceChannels: jest.fn().mockResolvedValue([]),
      topMembers: jest
        .fn()
        .mockResolvedValue([{ userId: 'u1', username: 'bob', messages: 50 }]),
      member: jest.fn().mockResolvedValue(null),
    };
    profiles = { get: jest.fn().mockResolvedValue({ language: 'en' }) };
    redis = { ping: jest.fn().mockResolvedValue(1) };
    interaction = {
      guildId: 'g1',
      guild: { name: 'The Aslume', iconURL: () => null },
      client: { ws: { ping: 42 } },
      createdTimestamp: Date.now(),
      reply: jest.fn().mockResolvedValue(undefined),
    };
    commands = new DiscordCommands(activity, profiles, redis);
  });

  const reply = () => interaction.reply.mock.calls[0][0];

  it('/ping reports gateway, database and Redis latency privately', async () => {
    await commands.onPing([interaction]);
    expect(reply().flags).toBe(MessageFlags.Ephemeral);
    expect(reply().content).toContain('Gateway: 42 ms');
    expect(reply().content).toContain('database: 3 ms');
    expect(reply().content).toContain('Redis: 1 ms');
  });

  it('/help lists the commands in the server language', async () => {
    await commands.onHelp([interaction]);
    const embed = reply().embeds[0].toJSON();
    expect(embed.title).toBe('Sogga: commands');
    expect(embed.description).toContain('/ask question');
    profiles.get.mockResolvedValue({ language: 'pl' });
    interaction.reply.mockClear();
    await commands.onHelp([interaction]);
    expect(reply().embeds[0].toJSON().title).toBe('Sogga: komendy');
  });

  it('/stats builds the widget and is private unless asked to post', async () => {
    await commands.onStats([interaction], { days: 7 });
    const embed = reply().embeds[0].toJSON();
    expect(reply().flags).toBe(MessageFlags.Ephemeral);
    expect(embed.fields.find((f: any) => f.name === 'Messages').value).toBe(
      '**120** (+20%)',
    );
    expect(
      embed.fields.find((f: any) => f.name === 'Text channels').value,
    ).toContain('#general');

    interaction.reply.mockClear();
    await commands.onStats([interaction], { public: true });
    expect(reply().flags).toBeUndefined();
  });

  it('/stats outside a server does not query the database', async () => {
    interaction.guildId = null;
    await commands.onStats([interaction], {});
    expect(activity.overview).not.toHaveBeenCalled();
    expect(reply().content).toBe('Użyj tej komendy na serwerze.');
  });

  it('/top does not ping the listed members', async () => {
    await commands.onTop([interaction], { days: 30 });
    expect(activity.topMembers).toHaveBeenCalledWith('g1', 30, 10);
    expect(reply().allowedMentions).toEqual({ parse: [] });
    expect(reply().embeds[0].toJSON().description).toContain('<@u1>');
  });

  it('/activity says so when the member is unknown', async () => {
    await commands.onActivity([interaction], {
      member: { id: 'u9', username: 'ghost' } as any,
    });
    expect(reply().content).toBe('No data about ghost yet.');
  });
});

describe('widgets', () => {
  it('draws sparklines and bars scaled to the largest value', () => {
    expect(sparkline([0, 4, 8])).toBe('▁▅█');
    expect(sparkline([0, 0])).toBe('▁▁');
    expect(bar(5, 10, 4)).toBe('██░░');
    expect(bar(0, 0, 3)).toBe('░░░');
  });

  it('shows the change against the previous period', () => {
    expect(trend(120, 100)).toBe('+20%');
    expect(trend(50, 100)).toBe('−50%');
    expect(trend(0, 0)).toBe('±0%');
  });

  it('splits long answers under the Discord limit, at line breaks', () => {
    const parts = splitMessage(`${'a'.repeat(1500)}\n${'b'.repeat(1500)}`);
    expect(parts).toEqual(['a'.repeat(1500), 'b'.repeat(1500)]);
    expect(splitMessage('short')).toEqual(['short']);
  });

  it('formats uptime', () => {
    expect(uptime(90)).toBe('1 min');
    expect(uptime(3 * 3600 + 120)).toBe('3 h 2 min');
    expect(uptime(2 * 86400 + 3600)).toBe('2 d 1 h');
  });
});

describe('developmentGuilds', () => {
  it('registers globally when the variable is empty or unset', () => {
    expect(developmentGuilds(undefined)).toBe(false);
    expect(developmentGuilds('')).toBe(false);
    expect(developmentGuilds(' , ')).toBe(false);
  });

  it('splits and trims a comma-separated list', () => {
    expect(developmentGuilds('123, 456')).toEqual(['123', '456']);
  });
});
