import { Module, DynamicModule } from '@nestjs/common';
import { ConfigModule } from '../config/config.module';
import { SignalMapperModule } from '../signal-mapper/signal-mapper.module';
import { AdapterRegistryService } from './adapter-registry.service';
import { ModbusModule } from './modbus/modbus.module';
import { OpcuaModule } from './opcua/opcua.module';
import { HttpModule } from './http/http.module';

/**
 * Dynamic module for protocol adapters
 * Note: Only one adapter should be enabled at a time via configuration
 */
@Module({})
export class AdaptersModule {
    static forRoot(): DynamicModule {
        return {
            module: AdaptersModule,
            imports: [
                ConfigModule,
                SignalMapperModule,
                ModbusModule, // Always import, conditionally enabled via config
                OpcuaModule, // Always import, conditionally enabled via config
                HttpModule, // Always import, conditionally enabled via config
                // Future adapters:
                // MqttModule,
            ],
            providers: [AdapterRegistryService],
            exports: [AdapterRegistryService],
        };
    }
}
