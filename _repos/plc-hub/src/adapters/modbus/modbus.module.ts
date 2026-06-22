import { Module } from '@nestjs/common';
import { SignalsConfigModule } from '../../signals-config/signals-config.module';
import { ModbusServerService } from './modbus-server.service';
import { ModbusAdapterService } from './modbus-adapter.service';

/**
 * Module for Modbus TCP protocol adapter
 */
@Module({
    imports: [SignalsConfigModule],
    providers: [ModbusServerService, ModbusAdapterService],
    exports: [ModbusServerService, ModbusAdapterService],
})
export class ModbusModule {}
