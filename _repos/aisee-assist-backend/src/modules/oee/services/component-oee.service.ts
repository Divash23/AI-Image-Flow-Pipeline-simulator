import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ComponentEntity } from '../../component/component.entity';
import { ProductionSessionService } from './production-session.service';
import { ConfigService } from '../../config/config.service';
import { InspectionResultEntity } from '../../inspection-result/inspection-result.entity';

@Injectable()
export class ComponentOeeService implements OnModuleDestroy {
    private readonly logger = new Logger(ComponentOeeService.name);
    private lastComponentTimestamp: Date | null = null;
    private isProductionActive = false;
    private productionMonitorInterval: NodeJS.Timeout | null = null;

    constructor(
        @InjectRepository(ComponentEntity)
        private readonly componentRepository: Repository<ComponentEntity>,
        private readonly productionSessionService: ProductionSessionService,
        private readonly configService: ConfigService,
    ) {}

    /**
     * Update OEE metrics when a component is processed
     * This should be called at the beginning of component processing
     */
    async startComponentProcessing(
        component: ComponentEntity,
    ): Promise<ComponentEntity> {
        // Get active production session
        const session =
            await this.productionSessionService.getOrCreateActiveSession();

        // Update component with production session and cycle start time
        component.productionSessionId = session.id;
        component.cycleStartTime = new Date();

        // Set theoretical cycle time based on component type (if available)
        // In a real implementation, this could be configurable per component type
        component.theoreticalCycleTimeSeconds = this.getTheoreticalCycleTime(
            component.componentType,
        );

        // Update production status
        this.lastComponentTimestamp = component.cycleStartTime;
        this.isProductionActive = true;

        // Start production monitoring if not already running
        if (!this.productionMonitorInterval) {
            this.startProductionMonitoring();
        }

        this.logger.debug(
            `Started processing component ${component.id} for session ${session.id}`,
        );
        return this.componentRepository.save(component);
    }

    /**
     * Update OEE metrics when a component's processing is complete
     * This should be called when inspection results are available
     */
    async finishComponentProcessing(
        component: ComponentEntity,
        inspectionResult: InspectionResultEntity,
    ): Promise<ComponentEntity> {
        // Set cycle end time
        component.cycleEndTime = new Date();

        // Update last component timestamp
        this.lastComponentTimestamp = component.cycleEndTime;

        // Make sure production is marked as active
        this.isProductionActive = true;

        // Ensure production monitoring is running
        if (!this.productionMonitorInterval) {
            this.startProductionMonitoring();
        }

        this.logger.debug(
            `Finished processing component ${component.id}, result code: ${inspectionResult.resultCode}`,
        );
        return this.componentRepository.save(component);
    }

    /**
     * Get the theoretical cycle time in seconds for a component type
     */
    private getTheoreticalCycleTime(_componentType?: string): number {
        // Default theoretical cycle time based on max components per hour
        const maxComponentsPerHour =
            this.configService.oee.maxTheoreticalComponentsPerHour;
        const defaultCycleTimeSeconds = 3600 / maxComponentsPerHour;

        // In a real implementation, we could have different cycle times per component type
        // For now, we'll use the default for all types
        return Math.round(defaultCycleTimeSeconds);
    }

    /**
     * Check if production is active based on the last component timestamp
     */
    isProduction(): boolean {
        if (!this.lastComponentTimestamp) {
            return false;
        }

        const now = new Date();
        const elapsedMs = now.getTime() - this.lastComponentTimestamp.getTime();
        const productionTimeoutMs =
            this.configService.oee.productionTimeoutMinutes * 60 * 1000; // Convert minutes to ms

        // If timeout exceeded, we're no longer in production
        if (elapsedMs > productionTimeoutMs) {
            if (this.isProductionActive) {
                this.isProductionActive = false;
                this.logger.log(
                    `Production inactive: no components for ${elapsedMs / 1000} seconds`,
                );
            }
            return false;
        }

        return true;
    }

    /**
     * Start a periodic check for production status
     * This will automatically end the production session if production becomes inactive
     */
    private startProductionMonitoring(): void {
        this.logger.log('Starting production monitoring on 30s interval');
        this.productionMonitorInterval = setInterval(async () => {
            // Check if production is still active
            const isActive = this.isProduction();

            // If production has become inactive, end the session and stop monitoring
            if (!isActive && this.lastComponentTimestamp) {
                this.logger.log(
                    'Production timeout detected, ending active session',
                );

                // End the active production session
                await this.productionSessionService.endActiveSession();

                // Clear the interval
                this.stopProductionMonitoring();
            }
        }, 30000); // 30 seconds interval
    }

    /**
     * Stop the production monitoring loop
     */
    private stopProductionMonitoring(): void {
        if (this.productionMonitorInterval) {
            clearInterval(this.productionMonitorInterval);
            this.productionMonitorInterval = null;
            this.logger.log('Production monitoring stopped');
        }
    }

    /**
     * Get metrics about component processing times
     */
    async getComponentProcessingMetrics(sessionId?: number): Promise<{
        averageCycleTimeSeconds: number;
        totalComponents: number;
        okComponents: number;
        nokComponents: number;
    }> {
        const queryBuilder = this.componentRepository
            .createQueryBuilder('component')
            .innerJoin('component.inspectionResult', 'result')
            .where('component.cycle_start_time IS NOT NULL')
            .andWhere('component.cycle_end_time IS NOT NULL');

        if (sessionId) {
            queryBuilder.andWhere(
                'component.production_session_id = :sessionId',
                { sessionId },
            );
        }

        // Get total components and avg cycle time
        const { count, avgCycleTime } = await queryBuilder
            .select([
                'COUNT(component.id) as count',
                'AVG(TIMESTAMPDIFF(SECOND, component.cycle_start_time, component.cycle_end_time)) as avgCycleTime',
            ])
            .getRawOne();

        // Get OK components
        const okQuery = queryBuilder
            .clone()
            .andWhere('result.result_code = 0')
            .select('COUNT(component.id) as count');

        const { count: okCount } = await okQuery.getRawOne();

        return {
            averageCycleTimeSeconds: Number(avgCycleTime) || 0,
            totalComponents: Number(count) || 0,
            okComponents: Number(okCount) || 0,
            nokComponents: Number(count) - Number(okCount) || 0,
        };
    }

    /**
     * Clean up resources when the module is destroyed
     */
    onModuleDestroy(): void {
        this.stopProductionMonitoring();
    }
}
