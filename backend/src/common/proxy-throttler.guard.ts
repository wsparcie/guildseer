import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Rate-limit keying that cannot be bypassed by rotating a client-supplied header.
 *
 * Fastify is started with `trustProxy` off by default (see main.ts), so `req.ip` is
 * the real connection peer and a spoofed `X-Forwarded-For` is ignored. When the
 * backend runs behind a trusted proxy that sets a trustworthy client-IP header
 * (e.g. Cloudflare's `cf-connecting-ip`, which the edge overwrites), set
 * `CLIENT_IP_HEADER` to that header name to key per real client instead of per proxy.
 */
@Injectable()
export class ProxyAwareThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, any>): Promise<string> {
    const header = process.env.CLIENT_IP_HEADER?.trim().toLowerCase();
    if (header) {
      const raw = req.headers?.[header];
      const value = Array.isArray(raw) ? raw[0] : raw;
      const first = typeof value === 'string' ? value.split(',')[0].trim() : '';
      if (first) return Promise.resolve(first);
    }
    return Promise.resolve(req.ip as string);
  }
}
