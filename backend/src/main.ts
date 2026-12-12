import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AuditExceptionFilter } from './common/audit-exception.filter';

/**
 * Parse `TRUST_PROXY` into the value Fastify/`proxy-addr` expects. Defaults to `false`
 * so a client-supplied `X-Forwarded-For` is never trusted (that was a rate-limit
 * bypass). Behind a trusted proxy set it to the proxy's IPs/CIDRs, e.g.
 * `TRUST_PROXY=10.0.0.0/8,172.16.0.0/12`, or the number of proxy hops.
 */
function parseTrustProxy(value?: string): boolean | number | string {
  const v = (value ?? '').trim();
  if (v === '' || v.toLowerCase() === 'false') return false;
  if (v.toLowerCase() === 'true') return true;
  if (/^\d+$/.test(v)) return Number(v);
  return v;
}

// Request logging that cannot leak credentials or be used for log injection:
// - the URL is logged without its query string (the Discord OAuth `code`/`state`
//   arrive as query parameters on /auth/discord/callback);
// - auth-related headers are redacted even if something logs the raw request.
const loggerOptions = {
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-goog-api-key"]',
    ],
    censor: '[REDACTED]',
  },
  serializers: {
    req(request: {
      id?: string;
      method?: string;
      url?: string;
      hostname?: string;
      ip?: string;
    }) {
      return {
        id: request.id,
        method: request.method,
        url: String(request.url ?? '').split('?')[0],
        hostname: request.hostname,
        remoteAddress: request.ip,
      };
    },
  },
};

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    // trustProxy is configurable so the app never trusts spoofable X-Forwarded-For by
    // default; see parseTrustProxy and backend/.env.example for deployment notes.
    new FastifyAdapter({
      logger: loggerOptions,
      trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
    }),
  );

  // Security headers on every backend response (the Next.js frontend adds the same
  // for its HTML routes; this also covers the API and /auth redirects). HSTS is only
  // meaningful over HTTPS, which is how the app is served in production.
  const instance = app.getHttpAdapter().getInstance();
  instance.addHook(
    'onSend',
    (
      _request: unknown,
      reply: { header: (name: string, value: string) => void },
      payload: unknown,
    ) => {
      reply.header(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains',
      );
      reply.header('X-Content-Type-Options', 'nosniff');
      reply.header('Referrer-Policy', 'same-origin');
      return payload;
    },
  );

  app.enableCors({
    origin:
      process.env.PUBLIC_URL ||
      process.env.FRONTEND_URL ||
      'http://localhost:3000',
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
    }),
  );

  // Audit authorization/authn denials and rate limiting without changing the response.
  app.useGlobalFilters(new AuditExceptionFilter(app.getHttpAdapter()));

  // Swagger documentation, development only: it lists every endpoint and would be
  // reachable without a session.
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Guildseer API')
      .setDescription('Discord bot API for guild and user tracking')
      .setVersion('1.0')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, document);
  }

  const port = process.env.PORT || 3001;
  await app.listen(port, '0.0.0.0');
  console.log(`Application is running on: http://localhost:${port}`);
}

bootstrap();
