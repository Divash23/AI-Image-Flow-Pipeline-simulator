import { Module, Global } from '@nestjs/common';
import { TriggerErrorStateService } from './trigger-error-state.service';

/**
 * Global module for trigger error state
 * Shared between TriggerCoordinator (writes) and SignalMapper (reads)
 */
@Global()
@Module({
    providers: [TriggerErrorStateService],
    exports: [TriggerErrorStateService],
})
export class TriggerErrorStateModule {}
