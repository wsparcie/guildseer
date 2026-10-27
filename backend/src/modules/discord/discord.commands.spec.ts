import { MessageFlags } from 'discord.js';
import { developmentGuilds } from '../../config/discord.config';
import { DiscordCommands } from './discord.commands';

describe('DiscordCommands', () => {
  let commands: DiscordCommands;
  let prisma: any;
  let interaction: any;

  beforeEach(() => {
    prisma = {
      userGuild: { count: jest.fn().mockResolvedValue(14) },
      message: {
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      voiceState: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    interaction = {
      guildId: 'g1',
      guild: { name: 'The Aslume' },
      client: { ws: { ping: 42 } },
      reply: jest.fn().mockResolvedValue(undefined),
    };
    commands = new DiscordCommands(prisma);
  });

  const reply = () => interaction.reply.mock.calls[0][0];

  it('/ping replies privately with the gateway latency', async () => {
    await commands.onPing([interaction]);
    expect(reply()).toEqual({
      content: 'Pong! Gateway latency: 42 ms',
      flags: MessageFlags.Ephemeral,
    });
  });

  it('/stats lists counts and the most active channels', async () => {
    prisma.message.count
      .mockResolvedValueOnce(3) // last 24 h
      .mockResolvedValueOnce(10); // last 7 days
    prisma.voiceState.count.mockResolvedValue(2);
    prisma.message.groupBy.mockResolvedValue([
      { channelId: 'c1', _count: { _all: 7 } },
      { channelId: 'c2', _count: { _all: 3 } },
    ]);

    await commands.onStats([interaction]);

    expect(prisma.message.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ by: ['channelId'], take: 5 }),
    );
    expect(reply().flags).toBe(MessageFlags.Ephemeral);
    expect(reply().content).toContain('Members tracked: 14');
    expect(reply().content).toContain('Messages: 10 (last 24 h: 3)');
    expect(reply().content).toContain('Voice channel joins: 2');
    expect(reply().content).toContain('1. <#c1>: 7\n2. <#c2>: 3');
  });

  it('/stats outside a server does not query the database', async () => {
    interaction.guildId = null;
    await commands.onStats([interaction]);
    expect(prisma.message.count).not.toHaveBeenCalled();
    expect(reply().content).toBe('Use this command on a server.');
  });

  it('/activity says so when the member is unknown', async () => {
    await commands.onActivity([interaction], {
      member: { id: 'u9', username: 'ghost' } as any,
    });
    expect(reply().content).toBe('No data about ghost yet.');
  });

  it('/activity shows status, messages and the last voice channel', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: { value: 'idle' },
    });
    prisma.message.count.mockResolvedValue(5);
    prisma.message.findFirst.mockResolvedValue({
      timestamp: new Date(1_700_000_000_000),
      channelId: 'c1',
    });
    prisma.voiceState.findFirst.mockResolvedValue({
      timestamp: new Date(1_700_000_100_000),
      channelName: 'General',
    });

    await commands.onActivity([interaction], {
      member: { id: 'u1', username: 'bob' } as any,
    });

    expect(prisma.message.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ guildId: 'g1', userId: 'u1' }),
    });
    expect(reply().content).toBe(
      [
        '**bob**: last 7 days',
        'Status: idle',
        'Messages: 5',
        'Last message: <t:1700000000:R> in <#c1>',
        'Last voice channel: General <t:1700000100:R>',
      ].join('\n'),
    );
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
