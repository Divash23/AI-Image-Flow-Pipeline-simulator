import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), {
        logger: ['log', 'warn', 'error', 'debug'],
    });

    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

    const port = parseInt(process.env.PORT ?? '4010', 10);
    await app.listen(port, '0.0.0.0');
    console.log(`Config hub running on port ${port}`);
}

bootstrap().catch(err => {
    console.error('Failed to start config hub:', err);
    process.exit(1);
});
