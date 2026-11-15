import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { LimitQueryDto, DaysQueryDto } from './api.controller';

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
});
