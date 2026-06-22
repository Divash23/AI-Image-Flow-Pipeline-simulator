import * as dotenv from 'dotenv';

import { IConfiguration, loadConfiguration } from './configuration';
import { Logger } from './logger';
import { ImageSaver } from './services/image-saver';
import { LocalStorageService } from './services/local-storage.service';
import { RedisService } from './services/redis.service';
import { ZeroMQBackendSource } from './services/zero-mq-backend-source';
import { ZeroMQDrain } from './services/zero-mq-drain';
import { ZeroMQResultRouterSource } from './services/zero-mq-result-router-source';

async function initServices(config: IConfiguration): Promise<void> {
    // Initialize Redis first and wait for it to be ready
    const logger = Logger.getInstance();
    logger.info('Initializing Redis service...');
    await RedisService.init(config.imsRedisHost, config.imsRedisPort);
    logger.info('Redis service initialized, proceeding with other services...');

    logger.info('Initializing LocalStorageService...');
    const localStorageService = new LocalStorageService(
        config.imsPathStoreLocal,
        config.imsStoreOriginalFilename,
    );
    localStorageService.initialize();

    logger.info('Initializing ZeroMQ Result Router Source...');
    ZeroMQResultRouterSource.init(config.imsZmqRr);

    logger.info('Initializing ZeroMQ Backend Source...');
    await ZeroMQBackendSource.init(
        config.imsZmqBck,
        config.imsPathStoreLocal,
        config.imsStoreOriginalFilename,
        localStorageService,
    );

    logger.info('Initializing Image Saver...');
    ImageSaver.init(
        config.imsPathStoreUpl,
        config.imsPathStoreLocal,
        config.imsStoreOriginalFilename,
        JSON.parse(config.imsLabelsMapping),
        localStorageService,
    );
    await RedisService.getInstance().initConfigHubIntegration(mapping =>
        ImageSaver.getInstance().setLabelsMapping(mapping),
    );

    logger.info('Initializing ZeroMQ Drain...');
    ZeroMQDrain.init(config.imsZmqUpl, config.imsPathStoreUpl);

    logger.info('All services initialized successfully');
}

async function main(): Promise<void> {
    dotenv.config();
    const config = loadConfiguration(process.argv);
    await initServices(config);
    Logger.getInstance().debug('Services initialized');
}

main().catch(err => {
    Logger.getInstance().error(`${new Date().toISOString()} Fatal error during startup`, err);
    process.exit(1);
});
