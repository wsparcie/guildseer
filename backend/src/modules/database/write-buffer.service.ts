import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from './prisma.service';

/** How often the buffer is written, and the hard cap that provides backpressure. */
const FLUSH_MS = 2000;
const MAX_BUFFER = 5000;

type Row = Record<string, unknown>;

/**
 * Buffers high-volume rows (messages, voice states) and writes them in batches with one
 * `createMany` per table. This keeps a busy server from doing one database round-trip per
 * event. When a queue is full the oldest row is dropped, so memory stays bounded during a
 * flood. Rows are unique on (id, timestamp), so re-delivered events are skipped.
 */
@Injectable()
export class WriteBufferService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WriteBufferService.name);
  private messages: Row[] = [];
  private voice: Row[] = [];
  private membership: Row[] = [];
  private timer?: NodeJS.Timeout;
  private flushing = false;

  constructor(private prisma: PrismaService) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.flush(), FLUSH_MS);
    // Do not keep the process alive just for the flush timer.
    this.timer.unref?.();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.flush();
  }

  enqueueMessage(data: Row): void {
    this.push(this.messages, data);
  }

  enqueueVoiceState(data: Row): void {
    // createMany does not run cuid() reliably across drivers; give each row an id here.
    this.push(this.voice, { id: randomUUID(), ...data });
  }

  enqueueMembershipEvent(data: Row): void {
    this.push(this.membership, {
      id: randomUUID(),
      timestamp: new Date(),
      ...data,
    });
  }

  get pending(): number {
    return this.messages.length + this.voice.length + this.membership.length;
  }

  private push(queue: Row[], data: Row): void {
    if (queue.length >= MAX_BUFFER) {
      queue.shift();
      this.logger.warn('Write buffer full: dropping the oldest row');
    }
    queue.push(data);
  }

  async flush(): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;
    const messages = this.messages.splice(0, this.messages.length);
    const voice = this.voice.splice(0, this.voice.length);
    const membership = this.membership.splice(0, this.membership.length);
    try {
      if (messages.length) {
        await this.prisma.message.createMany({
          data: messages as never[],
          skipDuplicates: true,
        });
      }
      if (voice.length) {
        await this.prisma.voiceState.createMany({
          data: voice as never[],
          skipDuplicates: true,
        });
      }
      if (membership.length) {
        await this.prisma.membershipEvent.createMany({
          data: membership as never[],
          skipDuplicates: true,
        });
      }
    } catch (error) {
      // The whole batch failed, so none of it was written: put it back if there is room.
      this.logger.warn(
        `Batch write failed, re-queueing ${messages.length + voice.length + membership.length} rows: ${(error as Error).message}`,
      );
      this.requeue(this.messages, messages);
      this.requeue(this.voice, voice);
      this.requeue(this.membership, membership);
    } finally {
      this.flushing = false;
    }
  }

  private requeue(queue: Row[], rows: Row[]): void {
    const room = Math.max(0, MAX_BUFFER - queue.length);
    queue.unshift(...rows.slice(-room));
  }
}
