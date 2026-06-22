import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { ProductionSessionEntity } from '../entities/production-session.entity';
import { ConfigService } from '../../config/config.service';

@Injectable()
export class ProductionSessionService implements OnModuleInit {
    private readonly logger = new Logger(ProductionSessionService.name);
    private activeSessionId: number | null = null;

    constructor(
        @InjectRepository(ProductionSessionEntity)
        private readonly productionSessionRepository: Repository<ProductionSessionEntity>,
        private readonly configService: ConfigService,
    ) {}

    /**
     * Called when the module is initialized
     * Automatically terminates any active production sessions on backend startup
     */
    async onModuleInit(): Promise<void> {
        await this.terminateActiveSessionsOnStartup();
    }

    /**
     * Finds and terminates any active production sessions
     * This is used on module initialization to clean up sessions that may have been
     * left active when the backend was restarted
     */
    async terminateActiveSessionsOnStartup(): Promise<void> {
        const activeSessions = await this.productionSessionRepository.find({
            where: { isActive: true },
        });

        if (activeSessions.length === 0) {
            this.logger.log('No active production sessions found on startup');
            return;
        }

        this.logger.log(
            `Found ${activeSessions.length} active production sessions on startup, marking them as finished`,
        );

        const now = new Date();
        for (const session of activeSessions) {
            session.isActive = false;
            session.endTime = now;
            await this.productionSessionRepository.save(session);
            this.logger.log(
                `Terminated session ${session.id} that was started at ${session.startTime}`,
            );
        }

        // Reset active session ID
        this.activeSessionId = null;
    }

    /**
     * Get the current active production session or create a new one if none exists
     */
    async getOrCreateActiveSession(): Promise<ProductionSessionEntity> {
        // If we have a cached active session ID, try to retrieve it
        if (this.activeSessionId) {
            const session = await this.productionSessionRepository.findOne({
                where: { id: this.activeSessionId, isActive: true },
            });

            if (session) {
                return session;
            }

            // If we couldn't find the session, reset the cached ID
            this.activeSessionId = null;
        }

        // Find active session in database
        const activeSession = await this.productionSessionRepository.findOne({
            where: { isActive: true },
            order: { startTime: 'DESC' },
        });

        if (activeSession) {
            this.activeSessionId = activeSession.id;
            return activeSession;
        }

        // No active session found, create a new one
        this.logger.log(
            'No active production session found, creating a new session',
        );

        // Calculate planned duration from production hours configuration
        const { startHour, endHour } = this.configService.oee.productionHours;
        const plannedDurationMinutes = (endHour - startHour) * 60;

        const newSession = this.productionSessionRepository.create({
            startTime: new Date(),
            isActive: true,
            plannedDurationMinutes,
            shiftIdentifier: 'Default',
        });

        const savedSession =
            await this.productionSessionRepository.save(newSession);
        this.activeSessionId = savedSession.id;

        this.logger.log(
            `Created new production session with ID: ${savedSession.id}`,
        );
        return savedSession;
    }

    /**
     * End the current active production session
     */
    async endActiveSession(): Promise<ProductionSessionEntity | null> {
        const activeSession = await this.productionSessionRepository.findOne({
            where: { isActive: true },
            order: { startTime: 'DESC' },
        });

        if (!activeSession) {
            this.logger.warn('No active production session found to end');
            return null;
        }

        activeSession.isActive = false;
        activeSession.endTime = new Date();

        const result =
            await this.productionSessionRepository.save(activeSession);
        this.activeSessionId = null;

        this.logger.log(`Ended production session with ID: ${result.id}`);
        return result;
    }

    /**
     * Get a specific production session by ID
     */
    async getSessionById(id: number): Promise<ProductionSessionEntity | null> {
        return this.productionSessionRepository.findOne({
            where: { id },
            relations: ['components', 'downtimeEvents'],
        });
    }

    /**
     * List all production sessions, with optional filtering
     */
    async listSessions(params: {
        startDate?: Date;
        endDate?: Date;
        activeOnly?: boolean;
    }): Promise<{ sessions: ProductionSessionEntity[]; total: number }> {
        const { startDate, endDate, activeOnly } = params;

        const queryBuilder =
            this.productionSessionRepository.createQueryBuilder('session');

        if (startDate) {
            queryBuilder.andWhere('session.start_time >= :startDate', {
                startDate,
            });
        }

        if (endDate) {
            queryBuilder.andWhere('session.start_time <= :endDate', {
                endDate,
            });
        }

        if (activeOnly) {
            queryBuilder.andWhere('session.is_active = :isActive', {
                isActive: true,
            });
        }

        const [sessions, total] = await queryBuilder
            .orderBy('session.start_time', 'DESC')
            .getManyAndCount();

        return { sessions, total };
    }

    async getSessionsBetween(
        startDate: Date,
        endDate: Date,
    ): Promise<ProductionSessionEntity[]> {
        return this.productionSessionRepository.find({
            where: {
                startTime: Between(startDate, endDate),
            },
        });
    }
}
