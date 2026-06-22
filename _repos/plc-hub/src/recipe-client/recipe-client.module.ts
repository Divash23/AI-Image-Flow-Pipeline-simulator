import { Module } from '@nestjs/common';
import { RecipeClientService } from './recipe-client.service';
import { ZeromqModule } from '../zeromq/zeromq.module';

/**
 * Module for ZMQ REQ client to Post-Processor
 * Used for recipe loading before camera triggers
 */
@Module({
    imports: [ZeromqModule],
    providers: [RecipeClientService],
    exports: [RecipeClientService],
})
export class RecipeClientModule {}
