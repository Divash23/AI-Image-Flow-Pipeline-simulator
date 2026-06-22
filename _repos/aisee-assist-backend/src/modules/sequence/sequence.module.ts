import { Module } from '@nestjs/common';
import { SequenceController } from './sequence.controller';
import { SequenceService } from './sequence.service';
import { RedisModule } from '../redis/redis.module';

@Module({
    imports: [RedisModule],
    controllers: [SequenceController],
    providers: [SequenceService],
    exports: [SequenceService],
})
export class SequenceModule {}
