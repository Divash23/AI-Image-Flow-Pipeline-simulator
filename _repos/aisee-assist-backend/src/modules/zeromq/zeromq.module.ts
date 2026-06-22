import { Module } from '@nestjs/common';
import { ZeroMqService } from './zeromq.service';
import { ZeroMqSourceService } from './zeromq-source/zeromq-source.service';
import { ZeroMqImsService } from './zeromq-ims/zeromq-ims.service';
import { ConfigModule } from '../config/config.module';

@Module({
    imports: [ConfigModule],
    providers: [ZeroMqService, ZeroMqSourceService, ZeroMqImsService],
    exports: [ZeroMqService, ZeroMqSourceService, ZeroMqImsService],
})
export class ZeroMqModule {}
