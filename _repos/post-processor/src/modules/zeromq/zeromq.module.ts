import { Module } from '@nestjs/common';
import { ZeroMqService } from './zeromq.service';
import { ConfigModule } from '../config/config.module';

@Module({
  imports: [ConfigModule],
  providers: [ZeroMqService],
  exports: [ZeroMqService],
})
export class ZeroMqModule {}
