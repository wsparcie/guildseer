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
    new FastifyAdapter({
      logger: {
        redact: ['req.headers.cookie', 'req.headers.authorization'],
        serializers: {
          req(req: { method: string; url: string; hostname: string; remoteAddress: string }) {
            const url = req.url?.replace(/([?&])(code|state)=[^&]*/g, '$1$2=[REDACTED]') ?? req.url;
            return { method: req.method, url, hostname: req.hostname, remoteAddress: req.remoteAddress };
          },
        },
      },
      trustProxy: true,
    }),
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
