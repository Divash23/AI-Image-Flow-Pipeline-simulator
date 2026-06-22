import { Subject } from 'rxjs';

import { ComponentDataDto } from '../dto';
import { Logger } from '../logger';
import { TriggerStrategy } from '../trigger-strategies';

export class TestFileProcessor {
    private static instance: TestFileProcessor | undefined;
    readonly events$ = new Subject<ComponentDataDto>();

    static init(strategyName: string): void {
        if (!this.instance) {
            this.instance = new TestFileProcessor();
            TriggerStrategy.init(strategyName, this.instance.events$);

            Logger.getInstance().info('TestFileProcessor successfully initialized.');
        } else {
            Logger.getInstance().debug(
                'TestFileProcessor is already initialized – resetting strategy for testing.',
            );
            TriggerStrategy.init(strategyName, this.instance.events$);
        }
    }

    static getInstance(): TestFileProcessor {
        if (!this.instance) {
            throw new Error('TestFileProcessor not initialized. Please call init first!');
        }
        return this.instance;
    }
}
