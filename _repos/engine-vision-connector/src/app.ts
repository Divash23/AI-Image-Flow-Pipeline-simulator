import * as dotenv from 'dotenv';

import { IConfiguration, loadConfiguration } from './configuration';
import { Logger } from './logger';
import { DrainZmqService } from './services/drain-zmq-service';
import { EngineZmqConnectorService } from './services/engine-zmq-connector-service';
import { ReceivingImagesViaZmqService } from './services/receiving-images-via-zmq-service';
import { SendStatusToRedisService } from './services/send-status-to-redis-service';

async function initServices(config: IConfiguration): Promise<void> {
    const fileWatcherZmqServiceSubjects = [];

    const fileWatcherZmqService1 = ReceivingImagesViaZmqService.init(
        config.evcZmqInput,
        'PLC2',
        true,
        'sub',
    );

    fileWatcherZmqServiceSubjects.push(fileWatcherZmqService1.events$);

    if (config.evcZmqInput2) {
        const fileWatcherZmqService2 = ReceivingImagesViaZmqService.init(
            config.evcZmqInput2,
            'PLC4',
            true,
            'sub',
        );
        fileWatcherZmqServiceSubjects.push(fileWatcherZmqService2.events$);
    }

    EngineZmqConnectorService.init(
        config.evcZmqEngine,
        false,
        'req',
        fileWatcherZmqServiceSubjects,
    );

    if (config.evcNetEngineUrl) {
        await SendStatusToRedisService.init(
            config.evcNetEngineUrl,
            config.evcNetEnginePort,
            config.evcRedisHost,
            config.evcRedisPort,
        );
    }

    DrainZmqService.init(config.evcZmqOutput, false, 'req');
}

async function main(): Promise<void> {
    dotenv.config();
    const config = loadConfiguration(process.argv);
    await initServices(config);
    Logger.getInstance().info('Services initialized');
}

main().catch(err => {
    Logger.getInstance().error(`${new Date().toISOString()} Fatal error during startup`, err);
    process.exit(1);
});
