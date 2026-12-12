import { ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { sanitizeLog } from './log-sanitize';

/**
 * Records security-relevant HTTP failures (unauthenticated, forbidden, cross-guild
 * authorization denial, and rate limiting) with the actor and source IP, then lets
 * the default Nest formatter build the response. This fills the audit gap for
 * authorization/authentication rejections and throttling (CWE-778) in one place.
 */
@Catch()
export class AuditExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger('Audit');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<{
      method?: string;
      url?: string;
      ip?: string;
      user?: { id?: string };
    }>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : 500;

    if ([401, 403, 404, 429].includes(status)) {
      this.logger.warn(
        `${sanitizeLog(request?.method)} ${sanitizeLog(
          String(request?.url ?? '').split('?')[0],
        )} -> ${status} actor=${sanitizeLog(
          request?.user?.id ?? 'anonymous',
        )} ip=${sanitizeLog(request?.ip ?? '?')}`,
      );
    }

    super.catch(exception, host);
  }
}
