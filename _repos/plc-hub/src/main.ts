import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { ConfigService } from './config/config.service';
import { ZeroMqTransport } from './zeromq/zeromq-transport';

async function bootstrap() {
    const logger = new Logger('Bootstrap');

    // Create main HTTP application
    const app = await NestFactory.create(AppModule, {
        cors: {
            origin: '*',
            methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
            preflightContinue: false,
            optionsSuccessStatus: 204,
        },
    });

    // Get config service
    const configService = app.get(ConfigService);

    // Connect ZeroMQ microservice for force commands (REP socket)
    // Uses NestJS microservice pattern with custom ZeroMQ transport
    app.connectMicroservice({
        strategy: new ZeroMqTransport({
            socketType: 'rep',
            bindAddress: configService.zmq.commandAddress,
        }),
    });

    // Start both HTTP server and microservice
    const port = configService.httpPort;
    await app.startAllMicroservices();
    await app.listen(port);

    logger.log(`PLC Hub is running on http://localhost:${port}`);
    logger.log(`Health check: http://localhost:${port}/health`);
    logger.log(`Debug endpoints: http://localhost:${port}/debug/status`);
    logger.log(`ZeroMQ force command handler listening at ${configService.zmq.commandAddress}`);
}

bootstrap();
