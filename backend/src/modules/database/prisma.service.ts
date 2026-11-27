import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();

    // Create TimescaleDB hypertables
    await this.createHypertables();

    // Compress old chunks so message content and voice history take less space at rest.
    await this.configureStorage();
  }

  private async createHypertables() {
    const hypertables = [
      { table: 'user_logs', column: 'timestamp' },
      { table: 'guild_logs', column: 'timestamp' },
      { table: 'user_guild_logs', column: 'timestamp' },
      { table: 'messages', column: 'timestamp' },
      { table: 'voice_states', column: 'timestamp' },
      { table: 'membership_events', column: 'timestamp' },
    ];

    for (const { table, column } of hypertables) {
      try {
        // First check if table exists and has data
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

        // Check if it's already a hypertable
        const hypertableCheck = await this.$queryRaw<Array<{ count: number }>>`
          SELECT COUNT(*) as count FROM timescaledb_information.hypertables 
          WHERE hypertable_name = ${table};
        `;

        if (hypertableCheck[0]?.count > 0) {
          console.log(`✅ ${table} is already a hypertable`);
          continue;
        }

        // Create hypertable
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

  /**
   * Enables TimescaleDB compression on the raw tables. Old chunks are compressed in the
   * background (messages after 7 days, voice after 3); queries still work and recent
   * writes always go to the newest, uncompressed chunk. Each step is idempotent and a
   * failure is logged rather than fatal, so a database without the policy functions
   * still starts.
   */
  private async configureStorage(): Promise<void> {
    const steps: { label: string; sql: string; query?: boolean }[] = [
      {
        label: 'messages compression',
        sql: `ALTER TABLE messages SET (timescaledb.compress, timescaledb.compress_segmentby = '"guildId", "channelId"', timescaledb.compress_orderby = 'timestamp DESC')`,
      },
      {
        label: 'messages compression policy',
        sql: `SELECT add_compression_policy('messages', INTERVAL '7 days', if_not_exists => TRUE)`,
        query: true,
      },
      {
        label: 'voice_states compression',
        sql: `ALTER TABLE voice_states SET (timescaledb.compress, timescaledb.compress_segmentby = '"guildId"', timescaledb.compress_orderby = 'timestamp DESC')`,
      },
      {
        label: 'voice_states compression policy',
        sql: `SELECT add_compression_policy('voice_states', INTERVAL '3 days', if_not_exists => TRUE)`,
        query: true,
      },
      {
        // Long-term daily counts that survive raw-message retention (no content kept).
        label: 'daily message aggregate',
        sql: `CREATE MATERIALIZED VIEW IF NOT EXISTS guild_daily_message_counts WITH (timescaledb.continuous) AS SELECT "guildId", time_bucket('1 day', timestamp) AS day, count(*)::int AS count FROM messages GROUP BY "guildId", day WITH NO DATA`,
      },
      {
        // Refresh only the last two days so older materialised buckets are never
        // recomputed after the raw rows are deleted.
        label: 'daily message aggregate policy',
        sql: `SELECT add_continuous_aggregate_policy('guild_daily_message_counts', start_offset => INTERVAL '2 days', end_offset => INTERVAL '1 hour', schedule_interval => INTERVAL '1 hour', if_not_exists => TRUE)`,
        query: true,
      },
    ];

    for (const step of steps) {
      try {
        if (step.query) await this.$queryRawUnsafe(step.sql);
        else await this.$executeRawUnsafe(step.sql);
        console.log(`🗜️  ${step.label} ready`);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : String(error);
        console.log(`⏳ ${step.label} skipped: ${message}`);
      }
    }
  }
}
