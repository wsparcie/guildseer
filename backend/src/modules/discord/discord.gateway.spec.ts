import { Logger } from '@nestjs/common';
import { Collection } from 'discord.js';
import { DiscordGateway } from './discord.gateway';

// Like discord.js User: `tag` is a getter on the prototype, so object spread drops it.
class FakeUser {
  constructor(
    public id: string,
    public username: string,
    public avatar: string | null = null,
  ) {}

  get tag() {
    return this.username;
  }
}

function fakeMember(id: string, status: string) {
  return {
    id,
    user: new FakeUser(id, `user${id}`),
    presence: { status, activities: [] },
    roles: { cache: new Collection() },
  };
}

describe('DiscordGateway', () => {
  let gateway: DiscordGateway;
  let discordService: {
    syncGuild: jest.Mock;
    syncUser: jest.Mock;
    syncUserGuild: jest.Mock;
    recordMembership: jest.Mock;
    removeMembership: jest.Mock;
  };
  let privacy: { isOptedOut: jest.Mock };
  let profiles: { get: jest.Mock };
  let guild: any;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    discordService = {
      syncGuild: jest.fn().mockResolvedValue(undefined),
      syncUser: jest.fn().mockResolvedValue(undefined),
      syncUserGuild: jest.fn().mockResolvedValue(undefined),
      recordMembership: jest.fn(),
      removeMembership: jest.fn().mockResolvedValue(undefined),
    };
    privacy = { isOptedOut: jest.fn().mockReturnValue(false) };
    profiles = {
      get: jest.fn().mockResolvedValue({
        excludedChannelIds: [],
        skipNsfw: true,
        storeContent: true,
      }),
    };
    gateway = new DiscordGateway(
      discordService as any,
      privacy as any,
      profiles as any,
    );
    const members = new Collection<string, any>([
      ['1', fakeMember('1', 'online')],
      ['2', fakeMember('2', 'idle')],
    ]);
    guild = {
      id: 'g1',
      name: 'Guild',
      members: { fetch: jest.fn().mockResolvedValue(members) },
    };
  });

  afterEach(() => jest.restoreAllMocks());

  function ready() {
    const client = {
      user: { username: 'Sogga' },
      guilds: { cache: new Collection([['g1', guild]]) },
    };
    return gateway.onReady([client] as any);
  }

  it('stores every member of every guild on start', async () => {
    await ready();

    expect(discordService.syncGuild).toHaveBeenCalledWith(guild);
    expect(guild.members.fetch).toHaveBeenCalledWith({ withPresences: true });
    expect(discordService.syncUser).toHaveBeenCalledTimes(2);
    expect(discordService.syncUser).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '1',
        tag: 'user1',
        username: 'user1',
        presence: expect.objectContaining({ status: 'online' }),
      }),
    );
    expect(discordService.syncUserGuild).toHaveBeenCalledTimes(2);
    expect(discordService.syncUserGuild).toHaveBeenCalledWith(
      expect.objectContaining({ id: '2' }),
      'g1',
    );
  });

  it('keeps going when one member fails to sync', async () => {
    discordService.syncUser.mockRejectedValueOnce(new Error('db down'));

    await ready();

    expect(discordService.syncUser).toHaveBeenCalledTimes(2);
    expect(discordService.syncUserGuild).toHaveBeenCalledTimes(1);
  });

  it('does not throw when the member fetch fails', async () => {
    guild.members.fetch.mockRejectedValue(new Error('missing intent'));

    await expect(ready()).resolves.toBeUndefined();
    expect(discordService.syncUser).not.toHaveBeenCalled();
  });

  it('keeps the tag on presence updates', async () => {
    const presence = { user: new FakeUser('3', 'carol'), status: 'dnd' };

    await gateway.onPresenceUpdate([null, presence]);

    expect(discordService.syncUser).toHaveBeenCalledWith(
      expect.objectContaining({ id: '3', tag: 'carol', presence }),
    );
  });

  it('records a join when a member is added', async () => {
    const member = { ...fakeMember('4', 'online'), guild };

    await gateway.onGuildMemberAdd([member] as any);

    expect(discordService.syncUserGuild).toHaveBeenCalledWith(member, 'g1');
    expect(discordService.recordMembership).toHaveBeenCalledWith(
      'g1',
      '4',
      'join',
    );
  });

  it('marks a member left and records the leave', async () => {
    await gateway.onGuildMemberRemove([{ id: '5', guild }] as any);

    expect(discordService.removeMembership).toHaveBeenCalledWith('g1', '5');
    expect(discordService.recordMembership).toHaveBeenCalledWith(
      'g1',
      '5',
      'leave',
    );
  });

  it('does not track opted-out members joining or leaving', async () => {
    privacy.isOptedOut.mockReturnValue(true);
    const member = { ...fakeMember('6', 'online'), guild };

    await gateway.onGuildMemberAdd([member] as any);
    await gateway.onGuildMemberRemove([member] as any);

    expect(discordService.syncUserGuild).not.toHaveBeenCalled();
    expect(discordService.recordMembership).not.toHaveBeenCalled();
    expect(discordService.removeMembership).not.toHaveBeenCalled();
  });
});
