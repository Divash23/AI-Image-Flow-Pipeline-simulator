import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InspectionResultEntity } from '../entities/inspection-result.entity';

@Injectable()
export class ExternalApiService {
    constructor(
        @InjectRepository(InspectionResultEntity)
        private inspectionResultRepository: Repository<InspectionResultEntity>,
    ) {}

    async getSystemHealth(): Promise<{ status: number }> {
        try {
            return { status: 0 }; // 0 = System ready
        } catch {
            return { status: 99 }; // 99 = System error
        }
    }

    private async waitForInspectionCompletion(
        componentId: string,
        timeoutMs = 600000, // 10 minutes
        pollIntervalMs = 1000, // 1 second
    ): Promise<InspectionResultEntity | null> {
        const startTime = Date.now();

        while (Date.now() - startTime < timeoutMs) {
            const result = await this.inspectionResultRepository.findOne({
                where: { componentId },
            });

            if (!result) {
                return null; // Component not found
            }

            if (result.inspectionCompleted) {
                return result;
            }

            // Wait before next poll
            await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
        }

        // Return the latest result after timeout, even if not completed
        return this.inspectionResultRepository.findOne({
            where: { componentId },
        });
    }

    async getInspectionResult(
        componentId: string,
        waitForCompletion = false,
    ): Promise<InspectionResultEntity | null> {
        if (!waitForCompletion) {
            return this.inspectionResultRepository.findOne({
                where: { componentId },
            });
        }

        return this.waitForInspectionCompletion(componentId);
    }

    async getLatestInspection(
        waitForCompletion = false,
        timeoutMs = 10000, // 10 seconds
    ): Promise<InspectionResultEntity | null> {
        // Find the most recent inspection that is in progress
        let latestInspection = await this.inspectionResultRepository
            .createQueryBuilder('inspection')
            .where('inspection.inspectionCompleted = :completed', {
                completed: false,
            })
            .orderBy('inspection.createdAt', 'DESC')
            .getOne();

        // If no in-progress inspection found, get the latest completed inspection
        if (!latestInspection) {
            latestInspection = await this.inspectionResultRepository
                .createQueryBuilder('inspection')
                .where('inspection.inspectionCompleted = :completed', {
                    completed: true,
                })
                .orderBy('inspection.createdAt', 'DESC')
                .limit(1)
                .getOne();
        }

        if (!latestInspection) {
            return null; // No inspections found at all
        }

        // Already completed, so just return it
        if (!waitForCompletion) {
            return latestInspection;
        }

        // Wait for the inspection to complete
        return this.waitForInspectionCompletion(
            latestInspection.componentId,
            timeoutMs,
        );
    }
}
