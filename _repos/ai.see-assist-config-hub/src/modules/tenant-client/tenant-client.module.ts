import { Global, Module } from '@nestjs/common';
import { TenantClientService } from './tenant-client.service';

@Global()
@Module({
    providers: [TenantClientService],
    exports: [TenantClientService],
})
export class TenantClientModule {}
