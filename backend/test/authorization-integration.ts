/*
 * Integration check for per-guild authorization against a real PostgreSQL database.
 * Not part of `npm test` (which is DB-free). Run it against a scratch database:
 *
 *   DATABASE_URL=postgresql://.../scratch npx prisma db push --skip-generate
 *   DATABASE_URL=postgresql://.../scratch npx ts-node test/authorization-integration.ts
 *
 * It seeds two guilds and two members, then proves that an admin scoped to one guild
 * cannot read the other guild or its member.
 */
import { strict as assert } from 'node:assert';
import { PrismaClient } from '@prisma/client';
import { ApiService } from '../src/modules/api/api.service';

async function main() {
  const prisma = new PrismaClient();
  const api = new ApiService(
    { prisma } as any,
    { get: async () => null, set: async () => undefined } as any,
    {} as any,
    {} as any,
  );

  const now = new Date();
  await prisma.guild.createMany({
    data: [
      {
        id: 'gA',
        name: { value: 'Guild A', timestamp: now },
        textChannels: [],
        voiceChannels: [],
        roles: [],
      },
      {
        id: 'gB',
        name: { value: 'Guild B', timestamp: now },
        textChannels: [],
        voiceChannels: [],
        roles: [],
      },
    ],
  });
  await prisma.user.createMany({
    data: [
      {
        id: 'uA',
        tag: 'alice',
        username: 'alice',
        status: { value: 'online', timestamp: now },
        activities: [],
      },
      {
        id: 'uB',
        tag: 'bob',
        username: 'bob',
        status: { value: 'online', timestamp: now },
        activities: [],
      },
    ],
  });
  await prisma.userGuild.createMany({
    data: [
      {
        userId: 'uA',
        guildId: 'gA',
        guildName: { value: 'Guild A', timestamp: now },
        joinedAt: now,
        roles: [],
      },
      {
        userId: 'uB',
        guildId: 'gB',
        guildName: { value: 'Guild B', timestamp: now },
        joinedAt: now,
        roles: [],
      },
    ],
  });

  // Admin of guild A only.
  const allowed = ['gA'];

  const users = await api.getUsers(50, allowed);
  assert.ok(
    users.every((u: any) => u.id === 'uA'),
    'getUsers leaked a member of another guild',
  );

  const guilds = await api.getGuilds(50, allowed);
  assert.deepEqual(
    guilds.map((g: any) => g.id),
    ['gA'],
    'getGuilds leaked another guild',
  );

  await assert.rejects(
    () => api.getGuild('gB', allowed),
    'getGuild allowed a foreign guild',
  );
  await assert.rejects(
    () => api.getUser('uB', allowed),
    'getUser allowed a foreign member',
  );
  await assert.rejects(
    () => api.getGuildUsers('gB', allowed),
    'getGuildUsers allowed a foreign guild',
  );

  console.log('authorization integration: OK (cross-guild reads blocked)');
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
