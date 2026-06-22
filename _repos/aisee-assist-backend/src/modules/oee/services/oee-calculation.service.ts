import {
    forwardRef,
    Inject,
    Injectable,
    Logger,
    OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { OeeDailySummaryEntity } from '../entities/oee-daily-summary.entity';
import { ConfigService } from '../../config/config.service';
import { ProductionSessionService } from './production-session.service';
import { ProductionDowntimeService } from './production-downtime.service';
import { ComponentService } from '../../component/component.service';
import { Cron } from '@nestjs/schedule';

@Injectable()
export class OeeCalculationService implements OnModuleInit {
    private readonly logger = new Logger(OeeCalculationService.name);

    constructor(
        @InjectRepository(OeeDailySummaryEntity)
        private readonly oeeDailySummaryRepository: Repository<OeeDailySummaryEntity>,
        private readonly configService: ConfigService,
        private readonly productionSessionService: ProductionSessionService,
        private readonly productionDowntimeService: ProductionDowntimeService,
        @Inject(forwardRef(() => ComponentService))
        private readonly componentService: ComponentService,
    ) {}

    /**
     * Lifecycle hook that runs when the module is initialized
     * Checks if there's an OEE record for yesterday and creates one if needed
     */
    async onModuleInit(): Promise<void> {
        try {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);

            // Format the date for logging
            const yesterdayFormatted = yesterday.toISOString().split('T')[0];

            // Check if we already have a record for yesterday
            const existingRecord = await this.getDailyOee(yesterday);

            if (!existingRecord) {
                this.logger.log(
                    `No OEE record found for ${yesterdayFormatted}, creating one during application bootstrap`,
                );
                await this.calculateDailyOee(yesterday);
                this.logger.log(
                    `OEE record for ${yesterdayFormatted} created successfully during bootstrap`,
                );
            } else {
                this.logger.log(
                    `OEE record for ${yesterdayFormatted} already exists, skipping creation`,
                );
            }
        } catch (error) {
            this.logger.error(
                'Error checking/creating OEE record during application bootstrap',
                error,
            );
        }
    }

    /**
     * Calculate and store OEE metrics for a specific date
     */
    async calculateDailyOee(date: Date): Promise<OeeDailySummaryEntity> {
        const startOfDay = new Date(date);
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date(date);
        endOfDay.setHours(23, 59, 59, 999);

        // Create production start and end times based on configured hours
        const productionStartTime = new Date(date);
        productionStartTime.setHours(
            this.configService.oee.productionHours.startHour,
            0,
            0,
            0,
        );

        const productionEndTime = new Date(date);
        productionEndTime.setHours(
            this.configService.oee.productionHours.endHour,
            0,
            0,
            0,
        );

        // Get or create the daily summary record
        let dailySummary = await this.oeeDailySummaryRepository.findOne({
            where: { date: startOfDay },
        });

        if (!dailySummary) {
            dailySummary = this.oeeDailySummaryRepository.create({
                date: startOfDay,
            });
        }

        // Get sessions for this day
        const { sessions } = await this.productionSessionService.listSessions({
            startDate: startOfDay,
            endDate: endOfDay,
        });
        // Initialize metrics
        let totalProductionMinutes = 0;
        let maxPlannedDurationMinutes = 0;

        // Calculate the expected production time in minutes for this day
        const expectedProductionMinutes =
            (productionEndTime.getTime() - productionStartTime.getTime()) /
            (1000 * 60);

        for (const session of sessions) {
            // Calculate actual session duration based on start and end times
            let sessionStartTime = new Date(session.startTime);

            // If session started before production hours, adjust to production start time
            if (sessionStartTime < productionStartTime) {
                sessionStartTime = new Date(productionStartTime);
            }

            // If session is still active, use current time as end time, but cap at production end time
            let sessionEndTime = session.endTime
                ? new Date(session.endTime)
                : new Date();

            // If session ended after production hours, adjust to production end time
            if (sessionEndTime > productionEndTime) {
                sessionEndTime = new Date(productionEndTime);
            }

            // Skip sessions that are entirely outside production hours
            if (sessionStartTime >= sessionEndTime) {
                continue;
            }

            // Calculate duration in minutes (only within production hours)
            const sessionDurationMinutes = Math.max(
                0,
                (sessionEndTime.getTime() - sessionStartTime.getTime()) /
                    (1000 * 60),
            );

            // Add to total production time (within production hours)
            totalProductionMinutes += sessionDurationMinutes;

            // Track maximum planned duration
            if (session.plannedDurationMinutes > maxPlannedDurationMinutes) {
                maxPlannedDurationMinutes = session.plannedDurationMinutes;
            }
        }

        // Use the expected production time as the theoretical max time
        maxPlannedDurationMinutes = Math.max(
            maxPlannedDurationMinutes,
            expectedProductionMinutes,
        );

        // Get total downtime for the production hours (not tied to specific sessions)
        const totalDowntimeMinutes =
            await this.productionDowntimeService.getTotalDowntimeMinutesBetween(
                productionStartTime,
                productionEndTime,
            );

        // Calculate actual production minutes (total time minus downtime)
        const actualProductionMinutes = Math.max(
            0,
            totalProductionMinutes - totalDowntimeMinutes,
        );

        // Calculate availability (actual / expected production time)
        const availability = Math.min(
            100,
            expectedProductionMinutes > 0
                ? (actualProductionMinutes / expectedProductionMinutes) * 100
                : 0,
        );

        // Get components processed during this date range

        const { results: components, total: totalComponents } =
            await this.componentService.getComponents({
                startDate: startOfDay,
                endDate: endOfDay,
                limit: 1e6, // no limit for oee calculation
            });

        // Separate OK from NOK components
        const okComponents = components.filter(
            c => c.inspectionResult && c.inspectionResult.resultCode === 1,
        ).length;

        const nokComponents = totalComponents - okComponents;

        // Calculate theoretical maximum components
        const maxComponentsPerHour =
            this.configService.oee.maxTheoreticalComponentsPerHour;
        const theoreticalMaxComponents =
            maxComponentsPerHour * (maxPlannedDurationMinutes / 60);

        // Calculate performance (actual components / theoretical max)
        const performance = Math.min(
            100,
            theoreticalMaxComponents > 0
                ? (totalComponents / theoreticalMaxComponents) * 100
                : 0,
        );

        // Calculate quality (good components / total components)
        const quality = Math.min(
            100,
            totalComponents > 0 ? (okComponents / totalComponents) * 100 : 0,
        );

        // Calculate OEE (availability × performance × quality)
        const oee = Math.min(
            100,
            (availability * performance * quality) / 10000,
        ); // Division by 10000 to account for percentages

        // Update the daily summary
        dailySummary.availability = Number(availability.toFixed(2));
        dailySummary.performance = Number(performance.toFixed(2));
        dailySummary.quality = Number(quality.toFixed(2));
        dailySummary.oee = Number(oee.toFixed(2));
        dailySummary.totalComponents = totalComponents;
        dailySummary.okComponents = okComponents;
        dailySummary.nokComponents = nokComponents;
        dailySummary.totalDowntimeMinutes = totalDowntimeMinutes;
        dailySummary.actualProductionMinutes = actualProductionMinutes;
        dailySummary.theoreticalProductionMinutes = expectedProductionMinutes;

        return this.oeeDailySummaryRepository.save(dailySummary);
    }

    /**
     * Get OEE summary for a specific date
     */
    async getDailyOee(date: Date): Promise<OeeDailySummaryEntity | null> {
        const startOfDay = new Date(date);
        startOfDay.setHours(0, 0, 0, 0);

        return this.oeeDailySummaryRepository.findOne({
            where: { date: startOfDay },
        });
    }

    /**
     * Get OEE trend for a specified period
     */
    async getOeeTrend(
        endDate: Date = new Date(),
        periodCount: number = this.configService.oee.trendPeriodCount,
        periodType: 'day' | 'week' | 'month' = this.configService.oee
            .trendPeriodType as 'day' | 'week' | 'month',
    ): Promise<OeeDailySummaryEntity[]> {
        const startDate = new Date(endDate);

        // Adjust start date based on period type
        if (periodType === 'day') {
            startDate.setDate(startDate.getDate() - periodCount);
        } else if (periodType === 'week') {
            startDate.setDate(startDate.getDate() - periodCount * 7);
        } else if (periodType === 'month') {
            startDate.setMonth(startDate.getMonth() - periodCount);
        }

        return this.oeeDailySummaryRepository.find({
            where: {
                date: Between(startDate, endDate),
            },
            order: {
                date: 'ASC',
            },
        });
    }

    /**
     * Calculate daily OEE at midnight every day
     */
    @Cron('0 0 * * *')
    async calculateDailyOeeJob(): Promise<void> {
        try {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);

            this.logger.log(
                `Running daily OEE calculation for ${yesterday.toISOString().split('T')[0]}`,
            );
            await this.calculateDailyOee(yesterday);
            this.logger.log('Daily OEE calculation completed successfully');
        } catch (error) {
            this.logger.error('Error in daily OEE calculation', error);
        }
    }
}
