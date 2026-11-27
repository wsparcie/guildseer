import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    // trustProxy: behind the dashboard proxy/tunnel, rule limits and rate limiting on
    // the real client IP via X-Forwarded-For instead of the proxy's IP.
    new FastifyAdapter({ logger: true, trustProxy: true }),
  );

  // Enable CORS. In production the dashboard proxies /api and /auth (same origin),
  // so this only matters for local development.
  app.enableCors({
    origin:
      process.env.PUBLIC_URL ||
      process.env.FRONTEND_URL ||
      'http://localhost:3000',
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
    }),
  );

  // Swagger documentation, development only: it lists every endpoint and would be
  // reachable without a session.
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('SOGGA Bot API')
      .setDescription('Discord bot API for guild and user tracking')
      .setVersion('1.0')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, document);
  }

  const port = process.env.PORT || 3001;
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 Application is running on: http://localhost:${port}`);
}

bootstrap();
