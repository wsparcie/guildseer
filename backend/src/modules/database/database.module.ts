import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RedisService } from './redis.service';
import { DatabaseService } from './database.service';

@Module({
  providers: [PrismaService, RedisService, DatabaseService],
  exports: [PrismaService, RedisService, DatabaseService],
})
export class DatabaseModule {}
