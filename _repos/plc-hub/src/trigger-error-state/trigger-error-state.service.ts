import { Injectable } from '@nestjs/common';
import { BehaviorSubject, Observable } from 'rxjs';

/**
 * Error codes for trigger coordination
 * Matches TriggerErrorCode enum in trigger-coordinator.service.ts
 */
export enum TriggerErrorCode {
    NONE = 0,
    RECIPE_NOT_FOUND = 1,
    POST_PROCESSOR_TIMEOUT = 2,
    POST_PROCESSOR_ERROR = 3,
    MISSING_RECIPE_ID = 4,
    REDIS_PUBLISH_FAILED = 5,
}

/**
 * Shared service for trigger error state
 * Used to communicate error codes between TriggerCoordinator and SignalMapper
 * without creating circular dependencies.
 */
@Injectable()
export class TriggerErrorStateService {
    private readonly errorCode$ = new BehaviorSubject<TriggerErrorCode>(TriggerErrorCode.NONE);

    /**
     * Set the current error code
     */
    setErrorCode(code: TriggerErrorCode): void {
        this.errorCode$.next(code);
    }

    /**
     * Get the current error code
     */
    getErrorCode(): TriggerErrorCode {
        return this.errorCode$.getValue();
    }

    /**
     * Observable stream of error code changes
     */
    get errorCodeChanges$(): Observable<TriggerErrorCode> {
        return this.errorCode$.asObservable();
    }

    /**
     * Clear error code (set to NONE)
     */
    clearErrorCode(): void {
        this.errorCode$.next(TriggerErrorCode.NONE);
    }
}
