/*
 * Local check of the activity SQL and the AI loop against a real PostgreSQL and a fake
 * Gemini API. Not part of `make test` (needs a database):
 *   DATABASE_URL=postgresql://... npx ts-node test/ai-integration.ts
 */
import { createServer } from 'http';
import { AddressInfo } from 'net';
import { PrismaClient } from '@prisma/client';
import { ActivityService } from '../src/modules/analytics/activity.service';
import { AiMemoryService } from '../src/modules/ai/ai-memory.service';
import { AiService } from '../src/modules/ai/ai.service';
import { AiTools } from '../src/modules/ai/ai-tools';
import { GeminiClient } from '../src/modules/ai/gemini.client';
import { GuildProfileService } from '../src/modules/ai/guild-profile.service';

const prisma = new PrismaClient();
const HOUR = 3600_000;

async function seed() {
  await prisma.guild.create({
    data: {
      id: 'g1',
      name: { value: 'Test Guild' },
      textChannels: [
        { id: 'c1', name: 'general' },
        { id: 'c2', name: 'memes' },
      ],
      voiceChannels: [{ id: 'v1', name: 'Lobby' }],
      roles: [],
    },
  });
  for (const [id, name] of [
    ['u1', 'ola'],
    ['u2', 'bob'],
  ]) {
    await prisma.user.create({
      data: {
        id,
        tag: name,
        username: name,
        status: { value: 'online' },
        activities: [{ name: 'Minecraft' }],
      },
    });
    await prisma.userGuild.create({
      data: {
        userId: id,
        guildId: 'g1',
        guildName: { value: 'Test Guild' },
        joinedAt: new Date('2025-01-01'),
        roles: [{ id: 'r', name: 'Gracz' }],
      },
    });
  }
  const now = Date.now();
  const messages = [];
  for (let i = 0; i < 60; i++) {
    messages.push({
      channelId: i % 3 ? 'c1' : 'c2',
      content: 'x',
      userId: i % 4 ? 'u1' : 'u2',
      guildId: 'g1',
      timestamp: new Date(now - i * 5 * HOUR),
    });
  }
  await prisma.message.createMany({ data: messages });
  await prisma.voiceState.createMany({
    data: [
      {
        channelId: 'v1',
        channelName: 'Lobby',
        isActive: true,
        userId: 'u1',
        guildId: 'g1',
        timestamp: new Date(now - 2 * HOUR),
      },
      {
        channelId: 'v1',
        channelName: 'Lobby',
        isActive: true,
        userId: 'u2',
        guildId: 'g1',
        timestamp: new Date(now - 3 * HOUR),
      },
    ],
  });
  await prisma.userLog.createMany({
    data: [
      {
        userId: 'u1',
        field: 'activities',
        newValue: [{ name: 'Minecraft' }],
        timestamp: new Date(now - 10 * HOUR),
      },
      {
        userId: 'u1',
        field: 'status',
        newValue: { value: 'online' },
        timestamp: new Date(now - 20 * HOUR),
      },
    ],
  });
}

/** Fake Gemini: first turn asks for a tool, second turn answers with what the tool returned. */
function fakeGemini() {
  const requests: any[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const json = JSON.parse(body);
      requests.push({ url: req.url, key: req.headers['x-goog-api-key'], json });
      const last = json.contents[json.contents.length - 1];
      const toolResult = last.parts.find(
        (p: any) => p.functionResponse,
      )?.functionResponse;
      const parts =
        json.tools && !toolResult
          ? [
              {
                functionCall: {
                  name: 'get_server_overview',
                  args: { days: 7 },
                },
              },
            ]
          : toolResult
            ? [
                {
                  text: `Wiadomości w 7 dni: ${toolResult.response.messages}, najaktywniejszy kanał: #${toolResult.response.topTextChannels[0].name}.`,
                },
              ]
            : [{ text: 'Podsumowanie: serwer żyje głównie wieczorami.' }];
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({ candidates: [{ content: { role: 'model', parts } }] }),
      );
    });
  });
  return { server, requests };
}

async function main() {
  await seed();
  const activity = new ActivityService(prisma as any);
  const show = (label: string, value: unknown) =>
    console.log(label, JSON.stringify(value));

  show('overview', await activity.overview('g1', 7));
  show(
    'daily',
    (await activity.daily('g1', 7)).map((d) => d.count),
  );
  const rhythm = await activity.rhythm('g1', 14);
  show(
    'byHour sum',
    rhythm.byHour.reduce((a, b) => a + b, 0),
  );
  show('byWeekday', rhythm.byWeekday);
  show('topChannels', await activity.topChannels('g1', 7, 5));
  show('voice', await activity.voiceChannels('g1', 7, 5));
  show('topMembers', await activity.topMembers('g1', 7, 5));
  const member = await activity.member('g1', 'u1');
  show('member', {
    messages7: member?.messagesLast7Days,
    activities: member?.frequentActivities,
    roles: member?.roles,
  });
  show('findMember', await activity.findMember('g1', 'OL'));

  const { server, requests } = fakeGemini();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as AddressInfo).port;
  const config: any = {
    get: (k: string) =>
      ({
        GEMINI_API_KEY: 'test-key',
        GEMINI_BASE_URL: `http://127.0.0.1:${port}`,
      })[k],
  };
  const store = new Map<string, string>();
  const redis: any = {
    incr: async (k: string) =>
      Number(store.set(k, String(Number(store.get(k) ?? 0) + 1)).get(k)),
    get: async (k: string) => store.get(k) ?? null,
    set: async (k: string, v: string) => void store.set(k, v),
  };
  const profiles = new GuildProfileService(prisma as any);
  const memory = new AiMemoryService(prisma as any);
  const tools = new AiTools(activity, profiles, {
    guilds: { cache: new Map() },
  } as any);
  const ai = new AiService(
    new GeminiClient(config),
    tools,
    memory,
    profiles,
    activity,
    redis,
  );

  const answer = await ai.ask({
    guildId: 'g1',
    userId: 'u1',
    canManage: false,
    guildName: 'Test Guild',
    username: 'ola',
    botName: 'Sogga',
    question: 'Ile było wiadomości?',
  });
  show('answer', answer);
  show(
    'model calls',
    requests.map((r) => ({
      url: r.url,
      key: r.key === 'test-key',
      turns: r.json.contents.length,
    })),
  );
  show(
    'memory rows',
    await prisma.aiMessage.count({ where: { guildId: 'g1', userId: 'u1' } }),
  );
  show(
    'history',
    (await memory.history('g1', 'u1')).map((c) => c.role),
  );

  show(
    'summary',
    await ai.summarize({
      guildId: 'g1',
      guildName: 'Test Guild',
      requesterId: 'u1',
    }),
  );
  show(
    'summary cached',
    await ai.summarize({
      guildId: 'g1',
      guildName: 'Test Guild',
      requesterId: 'u1',
    }),
  );
  show('requests total', requests.length);

  await profiles.addUserNote('g1', 'u1', 'Mów do mnie Ola');
  show('forget', await memory.forget('g1', 'u1'));
  server.close();
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
