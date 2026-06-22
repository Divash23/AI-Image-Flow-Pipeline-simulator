import * as dotenv from 'dotenv';

import { IConfiguration, loadConfiguration } from './configuration';
import { Logger } from './logger';
import { LogLevels } from './logger/log-levels';
import { ResultRouter } from './services/result-router';
import { ZeroMQSource } from './services/zero-mq-source';

async function initServices(config: IConfiguration): Promise<void> {
    ZeroMQSource.init(config.rrZmqInput);

    // Parse the captureIds mapping from JSON string to object
    let captureIdsMapping: Record<string, string> = {};
    try {
        captureIdsMapping = config.rrCaptureIdsMapping
            ? JSON.parse(config.rrCaptureIdsMapping)
            : {};
        Logger.getInstance().debug(
            `Loaded captureIds mapping: ${JSON.stringify(captureIdsMapping)}`,
        );
    } catch (error) {
        Logger.getInstance().error(`Failed to parse rrCaptureIdsMapping JSON: ${error}`);
    }

    ResultRouter.init(
        config.rrSharpThreads,
        config.rrRescaleFactor,
        config.rrPngQuality,
        config.rrPngPalette,
        config.rrImageType,
        captureIdsMapping,
    );

    const router = ResultRouter.getInstance();
    if (config.rrZmqIms) {
        router.addSubscriber(config.rrZmqIms, router.IMSEvents$);
    }
    router.addSubscriber(config.rrZmqBck, router.BCKEvents$);
    if (config.rrZmqTrp) {
        router.addSubscriber(config.rrZmqTrp, router.TRPEvents$);
    }
    if (config.rrZmqHub) {
        router.addSubscriber(config.rrZmqHub, router.HUBEvents$, 'push');
        Logger.getInstance().info(`PLC Hub drain initialized at ${config.rrZmqHub} (PUSH socket)`);
    }
}

async function main(): Promise<void> {
    dotenv.config();
    const config = loadConfiguration(process.argv);

    if (!config) {
        return;
    }

    if (
        config.logLevel === LogLevels.Debug &&
        config.rrImageType === 'png' &&
        config.rrPngQuality === 100 &&
        config.rrPngPalette === false
    ) {
        Logger.getInstance().warn(
            'PNG compression is completely disabled (RR_IMAGE_TYPE=png, RR_PNG_QUALITY=100, RR_PNG_PALETTE=false).',
        );
    }

    await initServices(config);

    Logger.getInstance().debug('Services initialized');
}

main().catch(err => {
    Logger.getInstance().error(`${new Date().toISOString()} Fatal error during startup`, err);
    process.exit(1);
});
