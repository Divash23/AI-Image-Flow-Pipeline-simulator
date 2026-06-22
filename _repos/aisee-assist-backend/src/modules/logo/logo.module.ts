import { Module } from '@nestjs/common';
import { LogoController } from './logo.controller';
import { ConfigModule } from '../config/config.module';

@Module({
    imports: [ConfigModule],
    controllers: [LogoController],
})
export class LogoModule {}
