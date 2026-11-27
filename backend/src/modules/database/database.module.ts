import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RedisService } from './redis.service';
import { DatabaseService } from './database.service';
import { RetentionService } from './retention.service';
import { PrivacyService } from './privacy.service';

@Module({
  providers: [
    PrismaService,
    RedisService,
    DatabaseService,
    RetentionService,
    PrivacyService,
  ],
  exports: [PrismaService, RedisService, DatabaseService, PrivacyService],
})
export class DatabaseModule {}
