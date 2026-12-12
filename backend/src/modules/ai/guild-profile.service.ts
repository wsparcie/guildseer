import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { GuildProfile } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../database/redis.service';

export const LANGUAGES = ['pl', 'en'] as const;
export const TONES = ['friendly', 'formal', 'playful', 'concise'] as const;

/** Replicas drop their in-process profile cache when a profile changes elsewhere. */
const PROFILE_INVALIDATE_CHANNEL = 'sogga:guildprofile:invalidate';

export type Language = (typeof LANGUAGES)[number];
export type Tone = (typeof TONES)[number];

export const MAX_GUILD_NOTES = 20;
export const MAX_USER_NOTES = 10;
export const MAX_NOTE_LENGTH = 200;

@Injectable()
export class GuildProfileService implements OnModuleInit {
  private readonly logger = new Logger(GuildProfileService.name);
  private cache = new Map<string, { profile: GuildProfile; at: number }>();
  private readonly TTL_MS = 30_000;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Without this, a settings change (e.g. turning message-content storage off) is
    // only honoured on the replica that handled the request; other replicas keep the
    // stale value for up to TTL_MS and keep storing content.
    try {
      await this.redis.subscribe(PROFILE_INVALIDATE_CHANNEL, (guildId) => {
        this.cache.delete(guildId);
      });
    } catch (error) {
      this.logger.warn(
        `Profile cache invalidation is unavailable: ${(error as Error).message}`,
      );
    }
  }

  async get(guildId: string): Promise<GuildProfile> {
    const hit = this.cache.get(guildId);
    if (hit && Date.now() - hit.at < this.TTL_MS) return hit.profile;

    const profile = (await this.prisma.guildProfile.findUnique({
      where: { guildId },
    })) ?? {
      guildId,
      language: 'pl',
      tone: 'friendly',
      aiEnabled: true,
      aiChannelIds: [],
      storeContent: false,
      retentionDays: 365,
      excludedChannelIds: [],
      skipNsfw: true,
      updatedAt: new Date(0),
    };
    this.cache.set(guildId, { profile, at: Date.now() });
    return profile;
  }

  async update(
    guildId: string,
    data: Partial<
      Pick<
        GuildProfile,
        | 'language'
        | 'tone'
        | 'aiEnabled'
        | 'aiChannelIds'
        | 'storeContent'
        | 'retentionDays'
        | 'excludedChannelIds'
        | 'skipNsfw'
      >
    >,
  ) {
    const profile = await this.prisma.guildProfile.upsert({
      where: { guildId },
      update: data,
      create: { guildId, ...data },
    });
    this.cache.delete(guildId);
    // Consent revocation takes effect immediately: blank already-stored message text
    // instead of waiting for the next retention run. Every writer (/config, /setup,
    // PATCH settings) goes through this method, so this is the single choke point.
    if (data.storeContent === false) {
      const cleared = await this.prisma.message.updateMany({
        where: { guildId, content: { not: '' } },
        data: { content: '' },
      });
      this.logger.log(
        `Content storage disabled for guild ${guildId}; cleared ${cleared.count} messages`,
      );
    }
    // Tell the other replicas to drop their cached copy of this profile.
    await this.redis
      .publish(PROFILE_INVALIDATE_CHANNEL, guildId)
      .catch((error) =>
        this.logger.warn(
          `Could not publish profile invalidation for ${guildId}: ${(error as Error).message}`,
        ),
      );
    return profile;
  }

  allowsChannel(profile: GuildProfile, channelId: string) {
    return (
      profile.aiChannelIds.length === 0 ||
      profile.aiChannelIds.includes(channelId)
    );
  }

  async guildNotes(guildId: string) {
    return this.prisma.guildNote.findMany({
      where: { guildId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async userNotes(guildId: string, userId: string) {
    return this.prisma.userNote.findMany({
      where: { guildId, userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addGuildNote(guildId: string, authorId: string, text: string) {
    await this.prisma.guildNote.create({
      data: { guildId, authorId, text: clip(text) },
    });
    await this.trim('guildNote', { guildId }, MAX_GUILD_NOTES);
  }

  async addUserNote(guildId: string, userId: string, text: string) {
    await this.prisma.userNote.create({
      data: { guildId, userId, text: clip(text) },
    });
    await this.trim('userNote', { guildId, userId }, MAX_USER_NOTES);
  }

  async clearGuildNotes(guildId: string) {
    return (await this.prisma.guildNote.deleteMany({ where: { guildId } }))
      .count;
  }

  private async trim(
    model: 'guildNote' | 'userNote',
    where: { guildId: string; userId?: string },
    keep: number,
  ) {
    const query = {
      where,
      orderBy: { createdAt: 'desc' as const },
      skip: keep,
      select: { id: true },
    };
    const old =
      model === 'guildNote'
        ? await this.prisma.guildNote.findMany(query)
        : await this.prisma.userNote.findMany({
            ...query,
            where: { ...where, userId: where.userId ?? '' },
          });
    if (old.length === 0) return;
    const ids = { id: { in: old.map((n) => n.id) } };
    if (model === 'guildNote') {
      await this.prisma.guildNote.deleteMany({ where: ids });
    } else {
      await this.prisma.userNote.deleteMany({ where: ids });
    }
  }
}

function clip(text: string) {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE_LENGTH);
}
