import { Module, forwardRef } from '@nestjs/common';
import { ZeromqService } from './zeromq.service';
import { ResultSubscriberService } from './result-subscriber.service';
import { ForceCommandHandlerService } from './force-command-handler.service';
import { SignalStatePublisherService } from './signal-state-publisher.service';
import { ForceCommandController } from './force-command.controller';
import { ConfigModule } from '../config/config.module';
import { LoggerModule } from '../logger/logger.module';
import { SignalMapperModule } from '../signal-mapper/signal-mapper.module';

/**
 * Module for ZeroMQ communication
 */
@Module({
    imports: [ConfigModule, LoggerModule, forwardRef(() => SignalMapperModule)],
    controllers: [ForceCommandController],
    providers: [
        ZeromqService,
        ResultSubscriberService,
        ForceCommandHandlerService,
        SignalStatePublisherService,
    ],
    exports: [
        ZeromqService,
        ResultSubscriberService,
        ForceCommandHandlerService,
        SignalStatePublisherService,
    ],
})
export class ZeromqModule {}
