import { AiRateLimitError, AiService } from './ai.service';
import { AiTools } from './ai-tools';
import { GeminiClient } from './gemini.client';
import { chatSystemPrompt } from './prompts';

const ctx = { guildId: 'g1', userId: 'u1', canManage: false };

describe('AiTools', () => {
  let activity: any;
  let profiles: any;
  let tools: AiTools;

  beforeEach(() => {
    activity = {
      findMember: jest.fn(),
      member: jest.fn().mockResolvedValue({ username: 'ola' }),
      rhythm: jest.fn().mockResolvedValue({ byHour: [], byWeekday: [] }),
      topChannels: jest.fn().mockResolvedValue([]),
      voiceChannels: jest.fn().mockResolvedValue([]),
      topMembers: jest.fn().mockResolvedValue([]),
    };
    profiles = { addUserNote: jest.fn(), addGuildNote: jest.fn() };
    // No guild in the client cache: members resolve from the database
    const client: any = { guilds: { cache: new Map() } };
    tools = new AiTools(activity, profiles, client);
  });

  it('lets a member look up themselves', async () => {
    activity.findMember.mockResolvedValue({ userId: 'u1', username: 'ola' });
    const result = await tools.run(
      'get_member_activity',
      { member: 'ola' },
      ctx,
    );
    expect(result.username).toBe('ola');
    expect(activity.member).toHaveBeenCalledWith('g1', 'u1');
  });

  it('refuses other members without Manage Server', async () => {
    activity.findMember.mockResolvedValue({ userId: 'u2', username: 'bob' });
    const result = await tools.run(
      'get_member_activity',
      { member: '<@222222222222222222>' },
      ctx,
    );
    expect(result.error).toMatch(/Manage Server/);
    expect(activity.member).not.toHaveBeenCalled();

    const allowed = await tools.run(
      'get_member_activity',
      { member: 'bob' },
      { ...ctx, canManage: true },
    );
    expect(allowed.error).toBeUndefined();
  });

  it('saves server notes only for managers', async () => {
    expect(
      (await tools.run('save_server_note', { note: 'x' }, ctx)).saved,
    ).toBe(false);
    expect(profiles.addGuildNote).not.toHaveBeenCalled();
    expect(
      (
        await tools.run(
          'save_server_note',
          { note: 'x' },
          { ...ctx, canManage: true },
        )
      ).saved,
    ).toBe(true);
    expect(
      (await tools.run('save_user_note', { note: 'likes chess' }, ctx)).saved,
    ).toBe(true);
    expect(profiles.addUserNote).toHaveBeenCalledWith(
      'g1',
      'u1',
      'likes chess',
    );
  });

  it('returns errors as data instead of throwing', async () => {
    activity.topMembers.mockRejectedValue(new Error('db down'));
    expect(await tools.run('get_top_members', {}, ctx)).toEqual({
      error: 'The lookup failed: db down',
    });
    expect(await tools.run('drop_tables', {}, ctx)).toEqual({
      error: 'Unknown tool drop_tables',
    });
  });
});

describe('AiService.ask', () => {
  let gemini: any;
  let tools: any;
  let memory: any;
  let redis: any;
  let service: AiService;

  beforeEach(() => {
    gemini = { enabled: true, model: 'gemini-test', generate: jest.fn() };
    tools = {
      run: jest
        .fn()
        .mockResolvedValue({ members: [{ username: 'bob', messages: 50 }] }),
    };
    memory = { history: jest.fn().mockResolvedValue([]), remember: jest.fn() };
    const profiles: any = {
      get: jest.fn().mockResolvedValue({ language: 'pl', tone: 'friendly' }),
      guildNotes: jest
        .fn()
        .mockResolvedValue([{ text: 'we say hi with "siema"' }]),
      userNotes: jest.fn().mockResolvedValue([]),
    };
    redis = {
      incr: jest.fn().mockResolvedValue(1),
      get: jest.fn(),
      set: jest.fn(),
    };
    service = new AiService(gemini, tools, memory, profiles, {} as any, redis);
  });

  const params = {
    ...ctx,
    guildName: 'The Aslume',
    username: 'ola',
    botName: 'Sogga',
    question: 'Kto był najaktywniejszy?',
  };

  it('runs the tools the model asks for, then answers and remembers', async () => {
    gemini.generate
      .mockResolvedValueOnce({
        role: 'model',
        parts: [
          {
            functionCall: { name: 'get_top_members', args: { days: 7 } },
            thoughtSignature: 'sig',
          },
        ],
      })
      .mockResolvedValueOnce({
        role: 'model',
        parts: [{ text: 'Najaktywniejszy był bob (50 wiadomości).' }],
      });

    const answer = await service.ask(params);

    expect(answer).toBe('Najaktywniejszy był bob (50 wiadomości).');
    expect(tools.run).toHaveBeenCalledWith(
      'get_top_members',
      { days: 7 },
      expect.objectContaining({ guildId: 'g1', userId: 'u1' }),
    );
    // Second turn: the question, the model's call (signature kept) and the tool's answer
    const second = gemini.generate.mock.calls[1][0];
    expect(second.contents[1].parts[0].thoughtSignature).toBe('sig');
    expect(second.contents[2]).toEqual({
      role: 'user',
      parts: [
        {
          functionResponse: {
            name: 'get_top_members',
            response: { members: [{ username: 'bob', messages: 50 }] },
          },
        },
      ],
    });
    expect(second.system).toContain('we say hi with "siema"');
    expect(memory.remember).toHaveBeenCalledWith(
      'g1',
      'u1',
      params.question,
      answer,
    );
  });

  it('stops a member after the rate limit', async () => {
    redis.incr.mockResolvedValue(11);
    await expect(service.ask(params)).rejects.toBeInstanceOf(AiRateLimitError);
    expect(gemini.generate).not.toHaveBeenCalled();
  });
});

describe('GeminiClient', () => {
  const config = (values: Record<string, string>) =>
    ({ get: (k: string) => values[k] }) as any;

  afterEach(() => jest.restoreAllMocks());

  it('sends the key in a header, the tools and no thinking for flash models', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              { content: { role: 'model', parts: [{ text: 'hej' }] } },
            ],
          }),
        ),
      );
    const client = new GeminiClient(
      config({ GEMINI_API_KEY: 'k', GEMINI_BASE_URL: 'http://fake' }),
    );

    const reply = await client.generate({
      system: 'sys',
      contents: [{ role: 'user', parts: [{ text: 'hi' }] }],
      tools: [{ name: 'f', description: 'd' }],
    });

    expect(reply).toEqual({ role: 'model', parts: [{ text: 'hej' }] });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'http://fake/v1beta/models/gemini-2.5-flash:generateContent',
    );
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'k',
    );
    expect(url).not.toContain('k=');
    const body = JSON.parse(init.body as string);
    expect(body.tools).toEqual([
      { functionDeclarations: [{ name: 'f', description: 'd' }] },
    ]);
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });

  it('turns API errors into a GeminiError and is off without a key', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 429,
              message: 'quota',
              status: 'RESOURCE_EXHAUSTED',
            },
          }),
          { status: 429 },
        ),
      );
    const client = new GeminiClient(config({ GEMINI_API_KEY: 'k' }));
    await expect(client.generate({ system: '', contents: [] })).rejects.toThrow(
      'Gemini HTTP 429: quota',
    );
    expect(new GeminiClient(config({})).enabled).toBe(false);
  });
});

describe('prompts', () => {
  it('carries language, tone and both kinds of notes', () => {
    const prompt = chatSystemPrompt({
      botName: 'Sogga',
      guildName: 'The Aslume',
      username: 'ola',
      canManage: true,
      language: 'en',
      tone: 'concise',
      now: new Date('2026-10-27T12:00:00Z'),
      guildNotes: ['server note'],
      userNotes: ['user note'],
    });
    expect(prompt).toContain('Answer in English');
    expect(prompt).toContain('Be brief');
    expect(prompt).toContain('a server manager');
    expect(prompt).toContain('- server note');
    expect(prompt).toContain('- user note');
  });
});
