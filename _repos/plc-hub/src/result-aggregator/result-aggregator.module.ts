import { Module } from '@nestjs/common';
import { ResultAggregatorService } from './result-aggregator.service';

/**
 * Module for result aggregation
 */
@Module({
    providers: [ResultAggregatorService],
    exports: [ResultAggregatorService],
})
export class ResultAggregatorModule {}
