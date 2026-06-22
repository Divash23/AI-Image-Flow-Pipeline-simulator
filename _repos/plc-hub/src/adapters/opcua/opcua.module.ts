import { Module } from '@nestjs/common';
import { SignalsConfigModule } from '../../signals-config/signals-config.module';
import { OpcuaServerService } from './opcua-server.service';
import { OpcuaAdapterService } from './opcua-adapter.service';

/**
 * OPC UA Protocol Module
 * Provides OPC UA server and adapter services
 */
@Module({
    imports: [SignalsConfigModule],
    providers: [OpcuaServerService, OpcuaAdapterService],
    exports: [OpcuaServerService, OpcuaAdapterService],
})
export class OpcuaModule {}
