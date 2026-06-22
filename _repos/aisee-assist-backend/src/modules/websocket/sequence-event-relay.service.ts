import {
    Injectable,
    Logger,
    OnModuleInit,
    OnModuleDestroy,
} from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { WebsocketService } from './websocket.service';
import {
    SequenceStartedEventDto,
    SequenceProgressEventDto,
    SequenceFinishedEventDto,
    SequenceStoppedEventDto,
} from './dto/sequence-events.dto';

@Injectable()
export class SequenceEventRelayService
    implements OnModuleInit, OnModuleDestroy
{
    private readonly logger = new Logger(SequenceEventRelayService.name);
    private readonly SEQUENCE_EVENTS_CHANNEL = 'sequence:events';

    constructor(
        private readonly redisService: RedisService,
        private readonly websocketService: WebsocketService,
    ) {}

    async onModuleInit() {
        this.logger.log('Initializing sequence event relay...');

        this.initializeRelay().catch(error => {
            this.logger.error(
                `Sequence event relay failed to initialize: ${error instanceof Error ? error.message : error}`,
            );
        });
    }

    private async initializeRelay(): Promise<void> {
        await this.redisService.getClient(true);

        try {
            await this.redisService.subscribe(
                this.SEQUENCE_EVENTS_CHANNEL,
                this.handleSequenceEvent.bind(this),
            );

            this.logger.log(
                `✓ Sequence event relay initialized - listening on channel: ${this.SEQUENCE_EVENTS_CHANNEL}`,
            );
        } catch (error) {
            this.logger.error(
                `Failed to subscribe to sequence events: ${error instanceof Error ? error.message : error}`,
            );
            throw error;
        }
    }

    async onModuleDestroy() {
        this.logger.log('Shutting down sequence event relay...');
        await this.redisService.unsubscribe(this.SEQUENCE_EVENTS_CHANNEL);
    }

    private async handleSequenceEvent(
        _channel: string,
        message: string,
    ): Promise<void> {
        try {
            const data = JSON.parse(message);

            if (!data.event) {
                this.logger.warn('Received sequence event without event type');
                return;
            }

            this.logger.debug(
                `Relaying sequence event: ${data.event} - ${data.sequenceName}`,
            );

            switch (data.event) {
                case 'started':
                    this.websocketService.emitSequenceStarted(
                        data as SequenceStartedEventDto,
                    );
                    break;

                case 'progress':
                    this.websocketService.emitSequenceProgress(
                        data as SequenceProgressEventDto,
                    );
                    break;

                case 'finished':
                    this.websocketService.emitSequenceFinished(
                        data as SequenceFinishedEventDto,
                    );
                    break;

                case 'stopped':
                    this.websocketService.emitSequenceStopped(
                        data as SequenceStoppedEventDto,
                    );
                    break;

                default:
                    this.logger.warn(
                        `Unknown sequence event type: ${data.event}`,
                    );
            }
        } catch (error) {
            this.logger.error(
                `Error handling sequence event: ${error instanceof Error ? error.message : error}`,
            );
        }
    }
}
