import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { ApiController } from './api.controller';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthService } from '../auth/auth.service';
import { ApiService } from './api.service';
import { ActivityService } from '../analytics/activity.service';
import { AiService } from '../ai/ai.service';

describe('ApiController JWT auth', () => {
  let app: INestApplication;
  const authService = { verifySession: jest.fn() };
  const apiService = { getUsers: jest.fn() };
  const activity = {
    daily: jest.fn(),
    rhythm: jest.fn(),
    topChannels: jest.fn(),
    voiceChannels: jest.fn(),
  };
  const ai = {
    enabled: true,
    model: 'gemini',
    summarize: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ApiController],
      providers: [
        JwtAuthGuard,
        { provide: AuthService, useValue: authService },
        { provide: ApiService, useValue: apiService },
        { provide: ActivityService, useValue: activity },
        { provide: AiService, useValue: ai },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    apiService.getUsers.mockResolvedValue([
      { id: '1', username: 'test', avatar: null },
    ]);
  });

  it('returns 401 without a token', () => {
    return request(app.getHttpServer()).get('/api/users').expect(401);
  });

  it('returns 200 with a valid Bearer token', async () => {
    authService.verifySession.mockReturnValue({
      id: '1',
      username: 'admin',
      avatar: null,
    });

    const response = await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', 'Bearer valid-token')
      .expect(200);

    expect(apiService.getUsers).toHaveBeenCalled();
    expect(response.body).toEqual([
      { id: '1', username: 'test', avatar: null },
    ]);
  });
});
