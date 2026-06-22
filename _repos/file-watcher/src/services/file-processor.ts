import { Subject } from 'rxjs';

import { ComponentDataDto } from '../dto';
import { Logger } from '../logger';
import { TriggerStrategy } from '../trigger-strategies';

export class FileProcessor {
    private static instance: FileProcessor | undefined;
    readonly events$ = new Subject<ComponentDataDto>();

    static init(strategyName: string): void {
        if (!this.instance) {
            this.instance = new FileProcessor();
            TriggerStrategy.init(strategyName, this.instance.events$);

            Logger.getInstance().info('FileProcessor successfully initialized.');
        } else {
            Logger.getInstance().debug(
                'FileProcessor is already initialized – resetting strategy for testing.',
            );
            TriggerStrategy.init(strategyName, this.instance.events$);
        }
    }

    static getInstance(): FileProcessor {
        if (!this.instance) {
            throw new Error('FileProcessor not initialized. Please call init first!');
        }
        if (global.gc) {
            // Force garbage collection
            global.gc();
        }

        return this.instance;
    }
}
