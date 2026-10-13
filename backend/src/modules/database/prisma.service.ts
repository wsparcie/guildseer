import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();

    await this.createHypertables();
  }

  private async createHypertables() {
    const hypertables = [
      { table: 'user_logs', column: 'timestamp' },
      { table: 'guild_logs', column: 'timestamp' },
      { table: 'user_guild_logs', column: 'timestamp' },
      { table: 'messages', column: 'timestamp' },
      { table: 'voice_states', column: 'timestamp' },
    ];

    for (const { table, column } of hypertables) {
      try {
        const result = await this.$queryRaw<Array<{ exists: boolean }>>`
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_name = ${table}
          );
        `;

        if (!result[0]?.exists) {
          console.log(
            `⏳ Table ${table} doesn't exist yet, skipping hypertable creation`,
          );
          continue;
        }

        const hypertableCheck = await this.$queryRaw<Array<{ count: number }>>`
          SELECT COUNT(*) as count FROM timescaledb_information.hypertables 
          WHERE hypertable_name = ${table};
        `;

        if (hypertableCheck[0]?.count > 0) {
          console.log(`✅ ${table} is already a hypertable`);
          continue;
        }

        await this.$executeRaw`
          SELECT create_hypertable(${table}, ${column}, 
            if_not_exists => TRUE,
            migrate_data => TRUE
          );
        `;

        console.log(`✅ Created hypertable for ${table}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);

        if (errorMessage.includes('already a hypertable')) {
          console.log(`✅ ${table} is already a hypertable`);
        } else if (errorMessage.includes('cannot create a unique index')) {
          console.log(
            `⚠️  Skipping ${table} - incompatible with TimescaleDB constraints`,
          );
        } else if (
          errorMessage.includes('relation') &&
          errorMessage.includes('does not exist')
        ) {
          console.log(
            `⏳ Table ${table} doesn't exist yet, will create hypertable after migration`,
          );
        } else {
          console.error(
            `❌ Error creating hypertable for ${table}:`,
            errorMessage,
          );
        }
      }
    }
  }
}
