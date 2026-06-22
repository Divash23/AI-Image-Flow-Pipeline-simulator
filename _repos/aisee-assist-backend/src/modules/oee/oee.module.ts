import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductionSessionEntity } from './entities/production-session.entity';
import { ProductionDowntimeEntity } from './entities/production-downtime.entity';
import { OeeDailySummaryEntity } from './entities/oee-daily-summary.entity';
import { ProductionSessionService } from './services/production-session.service';
import { ProductionDowntimeService } from './services/production-downtime.service';
import { OeeCalculationService } from './services/oee-calculation.service';
import { ComponentOeeService } from './services/component-oee.service';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule } from '../config/config.module';
import { ComponentModule } from '../component/component.module';
import { ComponentEntity } from '../component/component.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ProductionSessionEntity,
            ProductionDowntimeEntity,
            OeeDailySummaryEntity,
            ComponentEntity,
        ]),
        ScheduleModule.forRoot(),
        ConfigModule,
        forwardRef(() => ComponentModule),
    ],
    controllers: [],
    providers: [
        ProductionSessionService,
        ProductionDowntimeService,
        OeeCalculationService,
        ComponentOeeService,
    ],
    exports: [
        TypeOrmModule,
        ProductionSessionService,
        ProductionDowntimeService,
        OeeCalculationService,
        ComponentOeeService,
    ],
})
export class OeeModule {}
