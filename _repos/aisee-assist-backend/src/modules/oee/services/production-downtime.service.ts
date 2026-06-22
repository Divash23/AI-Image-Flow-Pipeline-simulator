import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { ProductionDowntimeEntity } from '../entities/production-downtime.entity';
import { ProductionSessionService } from './production-session.service';

@Injectable()
export class ProductionDowntimeService {
    private readonly logger = new Logger(ProductionDowntimeService.name);
    private activeDowntimeId: number | null = null;

    constructor(
        @InjectRepository(ProductionDowntimeEntity)
        private readonly productionDowntimeRepository: Repository<ProductionDowntimeEntity>,
        private readonly productionSessionService: ProductionSessionService,
    ) {}

    /**
     * Start a new downtime event for the active production session
     */
    async startDowntime(
        reasonCode?: string,
        reasonDescription?: string,
        isPlanned = false,
    ): Promise<ProductionDowntimeEntity> {
        // If there's already an active downtime, don't create a new one
        if (await this.hasActiveDowntime()) {
            throw new Error('There is already an active downtime event');
        }

        // Get the active session
        const activeSession =
            await this.productionSessionService.getOrCreateActiveSession();

        const newDowntime = this.productionDowntimeRepository.create({
            productionSessionId: activeSession.id,
            startTime: new Date(),
            reasonCode,
            reasonDescription,
            isPlanned,
        });

        const result =
            await this.productionDowntimeRepository.save(newDowntime);
        this.activeDowntimeId = result.id;

        this.logger.log(
            `Started downtime event with ID: ${result.id} for session ${activeSession.id}`,
        );
        return result;
    }

    /**
     * End the active downtime event
     */
    async endDowntime(): Promise<ProductionDowntimeEntity | null> {
        const activeDowntime = await this.getActiveDowntime();

        if (!activeDowntime) {
            this.logger.warn('No active downtime found to end');
            return null;
        }

        activeDowntime.endTime = new Date();

        const result =
            await this.productionDowntimeRepository.save(activeDowntime);
        this.activeDowntimeId = null;

        this.logger.log(`Ended downtime event with ID: ${result.id}`);
        return result;
    }

    /**
     * Check if there's an active downtime event
     */
    async hasActiveDowntime(): Promise<boolean> {
        const activeDowntime = await this.getActiveDowntime();
        return !!activeDowntime;
    }

    /**
     * Get the current active downtime event, if any
     */
    async getActiveDowntime(): Promise<ProductionDowntimeEntity | null> {
        // If we have a cached ID, try to use it first
        if (this.activeDowntimeId) {
            const downtime = await this.productionDowntimeRepository.findOne({
                where: { id: this.activeDowntimeId, endTime: undefined },
            });

            if (downtime) {
                return downtime;
            }

            this.activeDowntimeId = null;
        }

        // Get the active session
        const activeSession =
            await this.productionSessionService.getOrCreateActiveSession();

        // Find active downtime in database (no end time)
        return this.productionDowntimeRepository.findOne({
            where: {
                productionSessionId: activeSession.id,
                endTime: undefined,
            },
            order: { startTime: 'DESC' },
        });
    }

    /**
     * Get all downtime events for a specific session
     */
    async getDowntimeEventsForSession(
        sessionId: number,
        includeEnded = true,
    ): Promise<ProductionDowntimeEntity[]> {
        const queryBuilder = this.productionDowntimeRepository
            .createQueryBuilder('downtime')
            .where('downtime.production_session_id = :sessionId', {
                sessionId,
            });

        if (!includeEnded) {
            queryBuilder.andWhere('downtime.end_time IS NULL');
        }

        return queryBuilder.orderBy('downtime.start_time', 'DESC').getMany();
    }

    /**
     * Get total downtime for a specific session in minutes
     */
    async getTotalDowntimeMinutesForSession(
        sessionId: number,
    ): Promise<number> {
        const downtimeEvents =
            await this.getDowntimeEventsForSession(sessionId);

        let totalMinutes = 0;
        const now = new Date();

        for (const event of downtimeEvents) {
            const endTime = event.endTime || now;
            const durationMs = endTime.getTime() - event.startTime.getTime();
            totalMinutes += durationMs / (1000 * 60); // Convert ms to minutes
        }

        return Math.round(totalMinutes);
    }

    async getUnplannedDowntimeBetween(
        startDate: Date,
        endDate: Date,
    ): Promise<ProductionDowntimeEntity[]> {
        return this.productionDowntimeRepository.find({
            where: {
                startTime: Between(startDate, endDate),
                isPlanned: false,
            },
        });
    }

    /**
     * Get all downtime events that occurred within a specific date range
     */
    async getDowntimeEventsBetween(
        startDate: Date,
        endDate: Date,
    ): Promise<ProductionDowntimeEntity[]> {
        return this.productionDowntimeRepository.find({
            where: [
                // Events that started within the range
                { startTime: Between(startDate, endDate) },
                // Events that ended within the range
                { endTime: Between(startDate, endDate) },
                // Events that started before and ended after the range (spanning the entire range)
                {
                    startTime: Between(new Date(0), startDate),
                    endTime: Between(endDate, new Date(8640000000000000)), // Max date
                },
            ],
            order: { startTime: 'ASC' },
        });
    }

    /**
     * Calculate total downtime minutes within a specific date range
     */
    async getTotalDowntimeMinutesBetween(
        startDate: Date,
        endDate: Date,
    ): Promise<number> {
        const downtimeEvents = await this.getDowntimeEventsBetween(
            startDate,
            endDate,
        );
        let totalMinutes = 0;
        const now = new Date();

        for (const event of downtimeEvents) {
            // Adjust start time if it's before the range start
            const effectiveStartTime =
                event.startTime < startDate ? startDate : event.startTime;

            // Adjust end time if it's after the range end or if it's null
            const rawEndTime = event.endTime || now;
            const effectiveEndTime =
                rawEndTime > endDate ? endDate : rawEndTime;

            // Calculate duration in minutes
            const durationMs =
                effectiveEndTime.getTime() - effectiveStartTime.getTime();
            totalMinutes += Math.max(0, durationMs / (1000 * 60)); // Convert ms to minutes, ensure non-negative
        }

        return Math.round(totalMinutes);
    }
}
