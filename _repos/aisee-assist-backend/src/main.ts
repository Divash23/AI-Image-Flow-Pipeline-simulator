import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ExternalApiModule } from './external-api/external-api.module';
import * as fs from 'fs';
import { Logger, ValidationPipe } from '@nestjs/common';

async function bootstrap() {
    const logger = new Logger('Bootstrap');

    // Check for SSL certificates
    const certPath = '/app/build/certs/cert.pem';
    const keyPath = '/app/build/certs/key.pem';

    let httpsOptions: undefined | { cert: Buffer; key: Buffer } = undefined;

    try {
        if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
            httpsOptions = {
                cert: fs.readFileSync(certPath),
                key: fs.readFileSync(keyPath),
            };
            logger.log('SSL certificates found, enabling HTTPS');
        } else {
            logger.log('SSL certificates not found, using HTTP');
        }
    } catch (error) {
        logger.error(
            `Error checking SSL certificates: ${(error as Error).message}`,
        );
    }

    // Create main application
    const app = await NestFactory.create(AppModule, {
        cors: {
            origin: '*',
            methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
            preflightContinue: false,
            optionsSuccessStatus: 204,
            credentials: true,
            exposedHeaders: ['Content-Disposition'], // Expose filename header for downloads
        },
        httpsOptions,
    });

    // Global validation pipe for DTO validation
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    );

    const config = new DocumentBuilder()
        .setTitle('AI.SEE Assist API')
        .setDescription('The AI.SEE Assist API documentation')
        .setVersion('1.0')
        .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('swagger', app, document);

    // Create external API application
    const externalApp = await NestFactory.create(ExternalApiModule, {
        httpsOptions,
    });

    const externalConfig = new DocumentBuilder()
        .setTitle('AI.SEE Status API - Line Inspector External API')
        .setVersion('1.0')
        .build();

    const externalDocument = SwaggerModule.createDocument(
        externalApp,
        externalConfig,
    );
    SwaggerModule.setup('swagger', externalApp, externalDocument);

    // Start both servers
    const mainPort = process.env.BCK_NET_SERVER_PORT ?? 5000;
    const externalPort = process.env.EXTERNAL_API_BCK_NET_SERVER_PORT ?? 5001;

    await Promise.all([
        app.listen(mainPort, '0.0.0.0'),
        externalApp.listen(externalPort, '0.0.0.0'),
    ]);

    const protocol = httpsOptions ? 'HTTPS' : 'HTTP';
    logger.log(
        `Main application is running on ${protocol}://0.0.0.0:${mainPort}`,
    );
    logger.log(
        `External API is running on ${protocol}://0.0.0.0:${externalPort}`,
    );
}
bootstrap();
