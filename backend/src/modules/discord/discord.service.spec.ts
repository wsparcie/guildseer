import { DiscordService } from './discord.service';

describe('DiscordService data minimisation', () => {
  const buffer = { enqueueMessage: jest.fn(), enqueueVoiceState: jest.fn() };
  const database = {};
  let service: DiscordService;

  const message = {
    id: 'm1',
    channel: { id: 'c1' },
    content: 'secret text',
    createdAt: new Date(0),
    attachments: { size: 1, first: () => ({ url: 'https://x/f.png' }) },
    author: { id: 'u1' },
    guild: { id: 'g1' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DiscordService(database as any, buffer as any);
  });

  it('drops message text unless the guild opted in', () => {
    service.trackMessage(message);
    service.trackMessage(message, { storeContent: false });
    for (const call of buffer.enqueueMessage.mock.calls) {
      expect(call[0].content).toBe('');
      expect(call[0]).not.toHaveProperty('media');
    }
  });

  it('keeps message text when the guild opted in', () => {
    service.trackMessage(message, { storeContent: true });
    expect(buffer.enqueueMessage.mock.calls[0][0].content).toBe('secret text');
  });
});
