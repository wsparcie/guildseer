import { AuthService } from './auth.service';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

describe('AuthService', () => {
  it('throws when JWT_SECRET is missing', () => {
    const config = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService;
    const jwt = {} as JwtService;

    expect(() => new AuthService(config, jwt)).toThrow(/JWT_SECRET/);
  });

  it('throws when JWT_SECRET is too short', () => {
    const config = {
      get: jest.fn().mockReturnValue('short'),
    } as unknown as ConfigService;
    const jwt = {} as JwtService;

    expect(() => new AuthService(config, jwt)).toThrow(/JWT_SECRET/);
  });
});
