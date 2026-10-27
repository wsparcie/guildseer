import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { GeminiContent } from './gemini.client';

const HISTORY = 12;
const KEEP = 40;
const MAX_STORED_LENGTH = 2000;

@Injectable()
export class AiMemoryService {
  constructor(private prisma: PrismaService) {}

  async history(guildId: string, userId: string): Promise<GeminiContent[]> {
    const rows = await this.prisma.aiMessage.findMany({
      where: { guildId, userId },
      orderBy: { createdAt: 'desc' },
      take: HISTORY,
    });
    const contents = rows.reverse().map(
      (r): GeminiContent => ({
        role: r.role === 'model' ? 'model' : 'user',
        parts: [{ text: r.content }],
      }),
    );
    while (contents[0]?.role === 'model') contents.shift();
    return contents;
  }

  async remember(
    guildId: string,
    userId: string,
    question: string,
    answer: string,
  ) {
    await this.prisma.aiMessage.createMany({
      data: [
        {
          guildId,
          userId,
          role: 'user',
          content: question.slice(0, MAX_STORED_LENGTH),
        },
        {
          guildId,
          userId,
          role: 'model',
          content: answer.slice(0, MAX_STORED_LENGTH),
        },
      ],
    });
    const old = await this.prisma.aiMessage.findMany({
      where: { guildId, userId },
      orderBy: { createdAt: 'desc' },
      skip: KEEP,
      select: { id: true },
    });
    if (old.length) {
      await this.prisma.aiMessage.deleteMany({
        where: { id: { in: old.map((m) => m.id) } },
      });
    }
  }

  async forget(guildId: string, userId: string) {
    const [messages, notes] = await Promise.all([
      this.prisma.aiMessage.deleteMany({ where: { guildId, userId } }),
      this.prisma.userNote.deleteMany({ where: { guildId, userId } }),
    ]);
    return { messages: messages.count, notes: notes.count };
  }
}
