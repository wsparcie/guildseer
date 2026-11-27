import { BadRequestException, ValidationPipe } from '@nestjs/common';
import {
  LimitQueryDto,
  DaysQueryDto,
  GuildSettingsDto,
} from './api.controller';

describe('ApiController query validation', () => {
  const validationPipe = new ValidationPipe({ transform: true });

  describe('LimitQueryDto', () => {
    it('rejects ?limit=abc with 400', async () => {
      await expect(
        validationPipe.transform(
          { limit: 'abc' },
          { metatype: LimitQueryDto, type: 'query' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects ?limit=99999 with 400', async () => {
      await expect(
        validationPipe.transform(
          { limit: '99999' },
          { metatype: LimitQueryDto, type: 'query' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('accepts a valid limit', async () => {
      const value = await validationPipe.transform(
        { limit: '25' },
        { metatype: LimitQueryDto, type: 'query' },
      );
      expect(value).toEqual({ limit: 25 });
    });
  });

  describe('DaysQueryDto', () => {
    it('rejects ?days=abc with 400', async () => {
      await expect(
        validationPipe.transform(
          { days: 'abc' },
          { metatype: DaysQueryDto, type: 'query' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects ?days=31 with 400', async () => {
      await expect(
        validationPipe.transform(
          { days: '31' },
          { metatype: DaysQueryDto, type: 'query' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('accepts a valid days value', async () => {
      const value = await validationPipe.transform(
        { days: '7' },
        { metatype: DaysQueryDto, type: 'query' },
      );
      expect(value).toEqual({ days: 7 });
    });
  });

  describe('GuildSettingsDto', () => {
    const transform = (body: unknown) =>
      validationPipe.transform(body, {
        metatype: GuildSettingsDto,
        type: 'body',
      });

    it('accepts a valid settings patch', async () => {
      const value = await transform({
        language: 'en',
        tone: 'concise',
        aiEnabled: false,
        storeContent: false,
        retentionDays: 7,
        skipNsfw: true,
        excludedChannelIds: ['c1'],
      });
      expect(value).toMatchObject({ language: 'en', retentionDays: 7 });
    });

    it('rejects an unknown language or tone', async () => {
      await expect(transform({ language: 'de' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(transform({ tone: 'rude' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an out-of-range retention and a non-array channel list', async () => {
      await expect(transform({ retentionDays: 400 })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(
        transform({ excludedChannelIds: 'c1' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
