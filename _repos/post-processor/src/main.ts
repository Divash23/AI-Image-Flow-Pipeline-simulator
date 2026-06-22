import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';
import { AppTransport } from './app.transport';

async function bootstrap() {
  const logger = new Logger('Main');

  try {
    // Create a pure microservice application
    const app = await NestFactory.createMicroservice(AppModule.register(), {
      strategy: new AppTransport({
        socketType: 'rep',
        bindAddress: process.env.PP_ZMQ_INPUT as string,
      }),
    });

    logger.log(`Starting microservice on ${process.env.PP_ZMQ_INPUT}`);
    await app.listen();
  } catch (error) {
    logger.error(
      `Error starting microservice: ${(error as Error).message}`,
      (error as Error).stack,
    );
    process.exit(1);
  }
}

bootstrap();
