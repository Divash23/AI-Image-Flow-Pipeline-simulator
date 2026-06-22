import {
    Injectable,
    Logger,
    OnModuleDestroy,
    OnModuleInit,
    Inject,
    forwardRef,
} from '@nestjs/common';
import {
    InspectionStartEventDto,
    InspectionProgressEventDto,
    InspectionCompleteEventDto,
    FrontendEventDto,
} from './dto/inspection-event.dto';
import {
    AuthSettingsChangedEventDto,
    AuthForceLogoutEventDto,
    AuthRoleChangedEventDto,
} from './dto/auth-events.dto';
import {
    SequenceStartedEventDto,
    SequenceProgressEventDto,
    SequenceFinishedEventDto,
    SequenceStoppedEventDto,
} from './dto/sequence-events.dto';
import { WebsocketGateway } from './websocket.gateway';

@Injectable()
export class WebsocketService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(WebsocketService.name);
    private healthCheckInterval: ReturnType<typeof setInterval> | null = null;

    constructor(
        @Inject(forwardRef(() => WebsocketGateway))
        private readonly websocketGateway: WebsocketGateway,
    ) {}

    onModuleInit(): void {
        this.startHealthCheck();
    }

    onModuleDestroy(): void {
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
        }
    }

    // ============ Broadcast Methods (to all clients) ============

    emitInspectionStart(data: InspectionStartEventDto): void {
        this.logger.debug(
            `Emitting inspection start event for component ${data.componentId}`,
        );
        this.websocketGateway.server.emit('inspection:start', {
            ...data,
            inspectionCompleted: false,
        });
    }

    emitInspectionProgress(data: InspectionProgressEventDto): void {
        this.logger.debug(
            `Emitting inspection progress event for component ${data.componentId}: ${data.processedImages}/${data.totalImages}`,
        );
        this.websocketGateway.server.emit('inspection:progress', {
            ...data,
            inspectionCompleted: false,
        });
    }

    emitInspectionComplete(data: InspectionCompleteEventDto): void {
        this.logger.debug(
            `Emitting inspection complete event for component ${data.componentId}`,
        );
        this.websocketGateway.server.emit('inspection:complete', {
            ...data,
            inspectionCompleted: true,
        });
    }

    emitHealthcheck(status: string): void {
        this.websocketGateway.server.emit('healthcheck', status);
    }

    emitConfigMissing(message: string): void {
        this.websocketGateway.server.emit('config:missing', {
            message,
            timestamp: new Date().toISOString(),
        });
    }

    emitData(payload: FrontendEventDto): void {
        this.logger.debug('Emitting data event');
        this.websocketGateway.server.emit('data', payload);
    }

    emitCameraSettings(settings: string): void {
        this.logger.debug('Emitting camera settings');
        this.websocketGateway.server.emit('camera-settings', settings);
    }

    emitStatistics(statistics: any): void {
        this.logger.debug('Emitting statistics update');
        this.websocketGateway.server.emit('statistics:update', statistics);
    }

    emitStorageNotification(message: string, data?: Record<string, any>): void {
        this.logger.debug('Emitting storage notification');
        this.websocketGateway.server.emit('storage:notification', {
            message,
            ...data,
            timestamp: new Date().toISOString(),
        });
    }

    emitImageReady(
        imageId: number,
        componentId: string,
        captureId: string,
    ): void {
        this.logger.debug(`Emitting image:ready for imageId ${imageId}`);
        this.websocketGateway.server.emit('image:ready', {
            imageId,
            componentId,
            captureId,
        });
    }

    // ============ Sequence Events Broadcast (to all clients) ============

    emitSequenceStarted(data: SequenceStartedEventDto): void {
        this.logger.debug(
            `Emitting sequence started: ${data.sequenceName} (${data.sequenceUid})`,
        );
        this.websocketGateway.server.emit('sequence:started', data);
    }

    emitSequenceProgress(data: SequenceProgressEventDto): void {
        this.logger.debug(
            `Emitting sequence progress: ${data.sequenceName} - ${data.currentStep}/${data.totalSteps} (${data.progress}%)`,
        );
        this.websocketGateway.server.emit('sequence:progress', data);
    }

    emitSequenceFinished(data: SequenceFinishedEventDto): void {
        this.logger.debug(
            `Emitting sequence finished: ${data.sequenceName} (${data.sequenceUid})`,
        );
        this.websocketGateway.server.emit('sequence:finished', data);
    }

    emitSequenceStopped(data: SequenceStoppedEventDto): void {
        this.logger.debug(
            `Emitting sequence stopped: ${data.sequenceName} at step ${data.stoppedAtStep}/${data.totalSteps}`,
        );
        this.websocketGateway.server.emit('sequence:stopped', data);
    }

    // ============ Auth Broadcast (to all clients) ============

    emitAuthSettingsChanged(settings: AuthSettingsChangedEventDto): void {
        this.logger.log('Broadcasting auth settings change to all clients');
        this.websocketGateway.server.emit('auth:settings-changed', settings);
    }

    // ============ User-Targeted Methods (room-based) ============

    /**
     * Force logout a specific user (all their connected sockets across all instances)
     */
    emitUserForceLogout(
        userId: number,
        reason: AuthForceLogoutEventDto['reason'],
    ): void {
        const payload: AuthForceLogoutEventDto = { reason };

        this.logger.log(
            `Emitting force logout to user ${userId}, reason: ${reason}`,
        );

        this.websocketGateway.emitToUser(userId, 'auth:force-logout', payload);
    }

    /**
     * Notify a specific user of role change (all their connected sockets across all instances)
     */
    emitUserRoleChanged(userId: number, newRole: 'user' | 'admin'): void {
        const payload: AuthRoleChangedEventDto = { newRole };

        this.logger.log(
            `Emitting role change to user ${userId}, new role: ${newRole}`,
        );

        this.websocketGateway.emitToUser(userId, 'auth:role-changed', payload);
    }

    // ============ Health Check ============

    private startHealthCheck(): void {
        this.healthCheckInterval = setInterval(() => {
            const status = this.getHealthcheckStatus();
            this.emitHealthcheck(status);
        }, 30000);
    }

    private getHealthcheckStatus(): string {
        return 'OK';
    }
}
