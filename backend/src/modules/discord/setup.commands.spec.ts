import { MessageFlags } from 'discord.js';
import { SetupCommands } from './setup.commands';

describe('SetupCommands', () => {
  const base = {
    guildId: 'g1',
    language: 'pl',
    tone: 'friendly',
    aiEnabled: true,
    aiChannelIds: [],
    storeContent: true,
    retentionDays: 30,
    excludedChannelIds: [],
    skipNsfw: true,
    updatedAt: new Date(0),
  };
  let profiles: { get: jest.Mock; update: jest.Mock };
  let commands: SetupCommands;

  const interaction = () => ({
    guildId: 'g1' as string | null,
    user: { id: 'u1' },
    memberPermissions: { has: jest.fn().mockReturnValue(true) },
    reply: jest.fn().mockResolvedValue(undefined),
    update: jest.fn().mockResolvedValue(undefined),
  });

  beforeEach(() => {
    profiles = {
      get: jest.fn().mockResolvedValue(base),
      update: jest.fn().mockImplementation((_g: string, patch: object) => ({
        ...base,
        ...patch,
      })),
    };
    commands = new SetupCommands(profiles as any);
  });

  it('replies with the settings embed and buttons', async () => {
    const i = interaction();
    await commands.onSetup([i] as any);
    expect(i.reply).toHaveBeenCalledWith(
      expect.objectContaining({
        embeds: expect.any(Array),
        components: expect.any(Array),
        flags: MessageFlags.Ephemeral,
      }),
    );
  });

  it('updates a setting and re-renders on a button click', async () => {
    const i = interaction();
    await commands.onAiOff([i] as any);
    expect(profiles.update).toHaveBeenCalledWith('g1', { aiEnabled: false });
    expect(i.update).toHaveBeenCalledWith(
      expect.objectContaining({ embeds: expect.any(Array) }),
    );
  });

  it('sets retention from a preset button', async () => {
    await commands.onRetention90([interaction()] as any);
    expect(profiles.update).toHaveBeenCalledWith('g1', { retentionDays: 90 });
  });

  it('explains privacy from the privacy button', async () => {
    const i = interaction();
    await commands.onPrivacy([i] as any);
    expect(i.reply).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.stringContaining('/forget-me'),
        flags: MessageFlags.Ephemeral,
      }),
    );
  });

  it('refuses outside a guild', async () => {
    const i = interaction();
    i.guildId = null;
    await commands.onSetup([i] as any);
    expect(i.reply).toHaveBeenCalledWith(
      expect.objectContaining({ flags: MessageFlags.Ephemeral }),
    );
    expect(profiles.get).not.toHaveBeenCalled();
  });

  it('refuses a button click without Manage Server', async () => {
    const i = interaction();
    i.memberPermissions.has.mockReturnValue(false);
    await commands.onAiOff([i] as any);
    expect(i.reply).toHaveBeenCalledWith(
      expect.objectContaining({ flags: MessageFlags.Ephemeral }),
    );
    expect(profiles.update).not.toHaveBeenCalled();
  });
});
