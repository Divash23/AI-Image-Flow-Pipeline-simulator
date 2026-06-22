import { Module } from '@nestjs/common';
import { NetworkController } from './network.controller';
import { NetworkService } from './network.service';
import { ZeroMqModule } from '../zeromq/zeromq.module';
import { ConfigModule } from '../config/config.module';
import { RedisModule } from '../redis/redis.module';

@Module({
    imports: [ZeroMqModule, ConfigModule, RedisModule],
    controllers: [NetworkController],
    providers: [NetworkService],
})
export class NetworkModule {}
