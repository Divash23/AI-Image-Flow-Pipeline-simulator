import * as dotenv from 'dotenv';

import { IConfiguration, loadConfiguration } from './configuration';
import { Logger } from './logger';
import { FileProcessor } from './services/file-processor';
import { ZeroMQService } from './services/zero-mq-service';

async function initServices(config: IConfiguration): Promise<void> {
    FileProcessor.init(config.flwWatchStrategy);
    ZeroMQService.init(
        config.flwZmqOutput,
        config.flwFilesColorMode,
        config.flwFilesDeleteProcessedEnabled,
        config.flwFilesNameSchemeEnabled,
        config.flwFilesNameScheme,
        config.flwFilesStaticCaptureIdEnabled,
        config.flwFilesStaticCaptureIdEnabled ? config.flwFilesStaticCaptureId : undefined,
        config.flwScaleFactor,
        config.flwDateFormat,
    );
}

async function main(): Promise<void> {
    try {
        dotenv.config();
        const config = loadConfiguration(process.argv);
        await initServices(config);
        if (global.gc) {
            // Force garbage collection after initialization
            global.gc();
        }
        Logger.getInstance().info('Services initialized');
        Logger.getInstance().info('File-Watcher läuft und überwacht Dateien...');

        // Keep the process alive with a non-empty interval that performs a small task
        setInterval(() => {
            // Perform a small task to keep the event loop active
            if (global.gc && Math.random() < 0.01) {
                // Occasionally trigger GC (1% chance each interval)
                global.gc();
                Logger.getInstance().debug('Performed garbage collection');
            }
        }, 10000); // Run every 10 seconds

        // Additional heartbeat to log that the service is still running
        setInterval(() => {
            Logger.getInstance().info('File-Watcher is still running...');
        }, 300000); // Log every 5 minutes
    } catch (err) {
        Logger.getInstance().error(`Fatal error during startup`, err);
        process.exit(1);
    }
}

// Start the application
main().catch(err => {
    Logger.getInstance().error(`${new Date().toISOString()} Fatal error during startup`, err);
    process.exit(1);
});
