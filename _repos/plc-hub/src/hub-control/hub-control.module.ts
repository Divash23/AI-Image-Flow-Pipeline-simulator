import { Global, Module, forwardRef } from '@nestjs/common';
import { AdaptersModule } from '../adapters/adapters.module';
import { TrafficMonitorModule } from '../traffic-monitor/traffic-monitor.module';
import { HubControlController } from './hub-control.controller';
import { HubControlService } from './hub-control.service';
import { HubOverrideService } from './hub-override.service';

@Global()
@Module({
    imports: [AdaptersModule.forRoot(), forwardRef(() => TrafficMonitorModule)],
    controllers: [HubControlController],
    providers: [HubControlService, HubOverrideService],
    exports: [HubControlService, HubOverrideService],
})
export class HubControlModule {}
