import { Injectable } from '@nestjs/common';
import { GuildProfile } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export const LANGUAGES = ['pl', 'en'] as const;
export const TONES = ['friendly', 'formal', 'playful', 'concise'] as const;

export type Language = (typeof LANGUAGES)[number];
export type Tone = (typeof TONES)[number];

// Notes go into every prompt, so they are kept short and few.
export const MAX_GUILD_NOTES = 20;
export const MAX_USER_NOTES = 10;
export const MAX_NOTE_LENGTH = 200;

/**
 * Per-server behaviour (README: "dostosowane zachowanie dla każdej gildii"): settings from
 * /config plus notes the AI saved from earlier conversations, and per-member notes.
 */
@Injectable()
export class GuildProfileService {
  private cache = new Map<string, { profile: GuildProfile; at: number }>();
  private readonly TTL_MS = 30_000;

  constructor(private prisma: PrismaService) {}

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
      storeContent: true,
      retentionDays: 30,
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
    return profile;
  }

  /** May the bot answer mentions in this channel? */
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

  /** Adds a note and drops the oldest beyond the limit. */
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

  /** Keeps the newest `keep` notes. */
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
