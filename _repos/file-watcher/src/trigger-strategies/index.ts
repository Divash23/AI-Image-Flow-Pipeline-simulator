import { Subject } from 'rxjs';
import { ComponentDataDto } from 'src/dto';

import { getConfiguration, IConfiguration } from '../configuration';
import { Logger } from '../logger';
import { FileTriggerStrategy } from './file-trigger-strategy';
import { ITriggerStrategy } from './interfaces';
import { RedisTriggerStrategy } from './redis-trigger-strategy';

class TriggerStrategy {
    private static instance: TriggerStrategy | undefined;

    static init(strategyName: string, events: Subject<ComponentDataDto>): TriggerStrategy {
        if (this.instance) {
            Logger.getInstance().debug(
                'TriggerStrategy is already initialized. Resetting strategy for testing.',
            );
        } else {
            this.instance = new TriggerStrategy();
        }

        this.instance.loadStrategy(strategyName, events);

        return this.instance;
    }

    private loadStrategy(
        strategyName: string,
        events: Subject<ComponentDataDto>,
    ): ITriggerStrategy {
        try {
            const config: IConfiguration = getConfiguration();
            let triggerStrategy;

            switch (strategyName) {
                case 'file':
                    triggerStrategy = FileTriggerStrategy.init(config.flwWatchDirs, events);
                    break;
                case 'redis':
                    triggerStrategy = RedisTriggerStrategy.init(
                        config.flwRedisHost,
                        config.flwRedisPort,
                        config.flwWatchDirs,
                        events,
                        config.flwSearchVariable,
                        config.flwRedisSubscribeChannel,
                    );
                    break;
                default:
                    triggerStrategy = FileTriggerStrategy.init(config.flwWatchDirs, events);
            }

            return triggerStrategy;
        } catch (error) {
            throw new Error(`Failed to load strategy ${strategyName}: ${(error as Error).message}`);
        }
    }
}

export { TriggerStrategy };
