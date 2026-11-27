import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RedisService } from './redis.service';
import { DatabaseService } from './database.service';
import { RetentionService } from './retention.service';
import { PrivacyService } from './privacy.service';
import { WriteBufferService } from './write-buffer.service';

@Module({
  providers: [
    PrismaService,
    RedisService,
    DatabaseService,
    RetentionService,
    PrivacyService,
    WriteBufferService,
  ],
  exports: [
    PrismaService,
    RedisService,
    DatabaseService,
    PrivacyService,
    WriteBufferService,
  ],
})
export class DatabaseModule {}
