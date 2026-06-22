import { Injectable, Logger } from '@nestjs/common';
import { StatisticsResponseDto } from './dto/statistics.dto';
import { OeeCalculationService } from '../oee/services/oee-calculation.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { ComponentEntity } from '../component/component.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { ConfigService } from '../config/config.service';
import { ProductionSessionService } from '../oee/services/production-session.service';
import { ProductionDowntimeService } from '../oee/services/production-downtime.service';

@Injectable()
export class StatisticsService {
    private readonly logger = new Logger(StatisticsService.name);

    constructor(
        private readonly oeeCalculationService: OeeCalculationService,
        @InjectRepository(ComponentEntity)
        private readonly componentRepository: Repository<ComponentEntity>,
        @InjectRepository(InspectionResultEntity)
        private readonly inspectionResultRepository: Repository<InspectionResultEntity>,
        @InjectRepository(ImageResultLabelEntity)
        private readonly imageResultLabelRepository: Repository<ImageResultLabelEntity>,
        private readonly configService: ConfigService,
        private readonly productionSessionService: ProductionSessionService,
        private readonly productionDowntimeService: ProductionDowntimeService,
    ) {}

    /**
     * Returns statistics data for the system based on actual data
     */
    async getStatistics(): Promise<StatisticsResponseDto> {
        this.logger.log('Retrieving statistics data');

        // Get current date for calculations
        const today = new Date();
        const startOfToday = new Date(today);
        startOfToday.setHours(0, 0, 0, 0);

        // Get the last 7 days for defect timeline
        const startOfPastWeek = new Date(today);
        startOfPastWeek.setDate(startOfPastWeek.getDate() - 6); // 7 days including today
        startOfPastWeek.setHours(0, 0, 0, 0);

        // Get OEE trend for the last 6 days, plus today
        const oeeTrend = await this.oeeCalculationService.getOeeTrend(
            today,
            6,
            'day',
        );
        // Calculate hourly production data for today
        const hourlyProductionData = await this.calculateHourlyProductionData(
            startOfToday,
            today,
        );

        // Calculate defect timeline data for the past week
        const defectTimelineData = await this.calculateDefectTimelineData(
            startOfPastWeek,
            today,
        );

        // Calculate aggregate defect types
        const defectTypes = await this.calculateDefectTypes(
            startOfPastWeek,
            today,
        );

        // Calculate parts quality data
        const partsQualityData = await this.calculatePartsQualityData(
            startOfPastWeek,
            today,
        );

        // Calculate OEE data
        const oeeData = await this.calculateOeeData(oeeTrend);

        // Calculate MTBF, MTTR, and Uptime
        const {
            mtbfHours,
            mtbfMinutes,
            mttrHours,
            mttrMinutes,
            uptimePercentage,
        } = await this.calculateReliabilityMetrics(startOfPastWeek, today);

        return {
            hourlyProductionData,
            defectTimelineData,
            defectTypes,
            partsQualityData,
            oeeData,
            mtbf: { hours: mtbfHours, minutes: mtbfMinutes },
            mttr: { hours: mttrHours, minutes: mttrMinutes },
            uptime: uptimePercentage,
        };
    }

    /**
     * Calculate hourly production data for a specific date range
     */
    private async calculateHourlyProductionData(
        startDate: Date,
        endDate: Date,
    ) {
        // Get components created within the date range
        const components = await this.componentRepository.find({
            where: {
                createdAt: Between(startDate, endDate),
            },
            order: {
                createdAt: 'ASC',
            },
        });

        // Get the target hourly production rate
        const maxComponentsPerHour =
            this.configService.oee.maxTheoreticalComponentsPerHour;
        const targetPerHour = Math.round(maxComponentsPerHour * 0.85); // 85% of theoretical maximum

        // Group components by hour
        const hourlyProduction = new Map<string, number>();

        // Initialize hours based on configuration
        const { startHour, endHour } = this.configService.oee.productionHours;
        for (let hour = startHour; hour <= endHour; hour++) {
            const hourString = `${hour}:00`;
            hourlyProduction.set(hourString, 0);
        }

        // Count components per hour
        for (const component of components) {
            const hour = component.createdAt.getHours();
            const hourString = `${hour}:00`;

            if (hourlyProduction.has(hourString)) {
                hourlyProduction.set(
                    hourString,
                    hourlyProduction.get(hourString)! + 1,
                );
            }
        }

        // Format data for response
        return Array.from(hourlyProduction.entries()).map(
            ([hour, production]) => ({
                hour,
                production,
                target: targetPerHour,
                status:
                    production >= targetPerHour
                        ? ('on-track' as const)
                        : ('behind' as const),
            }),
        );
    }

    /**
     * Calculate defect timeline data for a specific date range
     */
    private async calculateDefectTimelineData(startDate: Date, endDate: Date) {
        // Get unique defect types from ImageResultLabelEntity
        const defectTypesResult = await this.imageResultLabelRepository
            .createQueryBuilder('imageResultLabel')
            .select('imageResultLabel.label as label')
            .distinct(true)
            .where(
                'imageResultLabel.createdAt BETWEEN :startDate AND :endDate',
                {
                    startDate,
                    endDate,
                },
            )
            .getRawMany();

        const defectTypes = defectTypesResult.map(result => result.label);

        // Group labels by day and defect type
        const dailyDefects: Record<string, Record<string, number>> = {};

        // Initialize 7 days with 0 for each defect type
        for (let i = 0; i < 7; i++) {
            const date = new Date(startDate);
            date.setDate(date.getDate() + i);
            const dateString = date.toLocaleDateString('de-DE').split('T')[0];

            dailyDefects[dateString] = {};
            for (const defectType of defectTypes) {
                dailyDefects[dateString][defectType] = 0;
            }
        }

        // Get all image result labels within the date range
        const labels = await this.imageResultLabelRepository.find({
            where: {
                createdAt: Between(startDate, endDate),
            },
            order: {
                createdAt: 'ASC',
            },
        });

        // Count defects by day and type
        for (const label of labels) {
            const dateString = label.createdAt
                .toLocaleDateString('de-DE')
                .split('T')[0];
            if (
                dailyDefects[dateString] &&
                defectTypes.find(defectType => defectType === label.label)
            ) {
                dailyDefects[dateString][label.label]++;
            }
        }

        // Format data for response (convert to array of objects)
        return Object.values(dailyDefects);
    }

    /**
     * Calculate aggregate defect types for a specific date range
     */
    private async calculateDefectTypes(startDate: Date, endDate: Date) {
        // Get all image result labels within the date range
        const labels = await this.imageResultLabelRepository.find({
            where: {
                createdAt: Between(startDate, endDate),
            },
        });

        // Count labels by type
        const defectCounts = new Map<string, number>();

        for (const label of labels) {
            const count = defectCounts.get(label.label) || 0;
            defectCounts.set(label.label, count + 1);
        }

        // Format data for response
        return Array.from(defectCounts.entries()).map(([name, value]) => ({
            name,
            value,
        }));
    }

    /**
     * Calculate parts quality data for a specific date range
     */
    private async calculatePartsQualityData(startDate: Date, endDate: Date) {
        // Get all inspection results within the date range that are completed
        const inspectionResults = await this.inspectionResultRepository.find({
            where: {
                createdAt: Between(startDate, endDate),
                inspectionCompleted: true,
            },
        });

        // Count OK and defect parts
        let okParts = 0;
        let defectParts = 0;

        for (const result of inspectionResults) {
            if (result.resultCode === 1) {
                okParts++;
            } else {
                defectParts++;
            }
        }

        return {
            okParts,
            defectParts,
            dailyTarget: this.configService.oee.dailyTarget,
        };
    }

    /**
     * Calculate OEE data based on OEE trends
     */
    private async calculateOeeData(oeeTrend: any[]) {
        // Get the most recent OEE metrics
        const latestOee =
            oeeTrend.length > 0 ? oeeTrend[oeeTrend.length - 1] : null;

        // If no OEE data exists, use defaults
        if (!latestOee) {
            return {
                oee: 0,
                availability: 0,
                performance: 0,
                quality: 0,
                trends: {
                    availability: [0, 0, 0, 0, 0, 0],
                    performance: [0, 0, 0, 0, 0, 0],
                    quality: [0, 0, 0, 0, 0, 0],
                    oee: [0, 0, 0, 0, 0, 0],
                },
            };
        }

        // Extract trend data
        const trends = {
            availability: oeeTrend.map(d => d.availability || 0),
            performance: oeeTrend.map(d => d.performance || 0),
            quality: oeeTrend.map(d => d.quality || 0),
            oee: oeeTrend.map(d => d.oee || 0),
        };

        return {
            oee: latestOee.oee || 0,
            availability: latestOee.availability || 0,
            performance: latestOee.performance || 0,
            quality: latestOee.quality || 0,
            trends,
        };
    }

    private async calculateReliabilityMetrics(startDate: Date, endDate: Date) {
        // Get total planned production time in minutes
        const productionSessions =
            await this.productionSessionService.getSessionsBetween(
                startDate,
                endDate,
            );
        const totalAvailableTime = productionSessions.reduce(
            (sum, session) => sum + session.plannedDurationMinutes,
            0,
        );

        // Get unplanned downtime events
        const unplannedDowntime =
            await this.productionDowntimeService.getUnplannedDowntimeBetween(
                startDate,
                endDate,
            );

        const numberOfFailures = unplannedDowntime.length;
        const totalDowntimeMinutes = unplannedDowntime.reduce((sum, event) => {
            if (event.startTime && event.endTime) {
                return (
                    sum +
                    (event.endTime.getTime() - event.startTime.getTime()) /
                        60000
                ); // Convert ms to minutes
            }
            return sum;
        }, 0);

        // Compute MTBF
        const totalUptimeMinutes = totalAvailableTime - totalDowntimeMinutes;
        const mtbfMinutes =
            numberOfFailures > 0
                ? totalUptimeMinutes / numberOfFailures
                : totalUptimeMinutes;
        const mtbfHours = Math.floor(mtbfMinutes / 60);

        // Compute MTTR
        const mttrMinutes =
            numberOfFailures > 0 ? totalDowntimeMinutes / numberOfFailures : 0;
        const mttrHours = Math.floor(mttrMinutes / 60);

        // Compute Uptime Percentage
        const uptimePercentage =
            totalAvailableTime > 0
                ? ((totalAvailableTime - totalDowntimeMinutes) /
                      totalAvailableTime) *
                  100
                : 100;

        return {
            mtbfHours,
            mtbfMinutes: Math.round(mtbfMinutes % 60),
            mttrHours,
            mttrMinutes: Math.round(mttrMinutes % 60),
            uptimePercentage: Math.round(uptimePercentage * 100) / 100, // Round to 2 decimal places
        };
    }
}
