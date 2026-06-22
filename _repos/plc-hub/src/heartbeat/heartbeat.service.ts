import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../logger/logger.service';

/**
 * Service to generate heartbeat counter (0-255) for watchdog monitoring
 */
@Injectable()
export class HeartbeatService implements OnModuleInit, OnModuleDestroy {
    /** Observable stream of heartbeat values */
    readonly heartbeat$ = new Subject<number>();

    /** Current heartbeat value */
    private _currentValue = 0;

    /** Interval timer reference */
    private intervalRef: NodeJS.Timeout | null = null;

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
    ) {}

    onModuleInit() {
        this.start();
    }

    onModuleDestroy() {
        this.stop();
    }

    /**
     * Get current heartbeat value
     */
    get currentValue(): number {
        return this._currentValue;
    }

    /**
     * Start heartbeat generation
     */
    private start(): void {
        const intervalMs = this.config.heartbeat.intervalMs;
        this.logger.log(`Starting heartbeat with ${intervalMs}ms interval`, 'Heartbeat');

        this.intervalRef = setInterval(() => {
            // Increment and wrap at 255
            this._currentValue = (this._currentValue + 1) % 256;
            this.heartbeat$.next(this._currentValue);
        }, intervalMs);
    }

    /**
     * Stop heartbeat generation
     */
    private stop(): void {
        if (this.intervalRef) {
            clearInterval(this.intervalRef);
            this.intervalRef = null;
            this.logger.log('Heartbeat stopped', 'Heartbeat');
        }
    }

    /**
     * Reset heartbeat counter
     */
    reset(): void {
        this._currentValue = 0;
        this.heartbeat$.next(this._currentValue);
    }
}
