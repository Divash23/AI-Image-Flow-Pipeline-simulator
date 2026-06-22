import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { ConfigService } from '../config/config.service';

@Injectable()
export class HealthService {
    private readonly logger = new Logger(HealthService.name);

    constructor(private readonly configService: ConfigService) {}

    async getEngineStatus(): Promise<{
        status: string;
        process_id?: string;
    }> {
        try {
            const url = `${this.configService.engineUrl}/inference/get-status`;
            const response = await axios.get<{
                status: string;
                process_id?: string;
            }>(url, {
                timeout: 5000,
            });
            return response.data;
        } catch (err) {
            this.logger.warn(
                `Engine status check failed: ${(err as Error).message}`,
            );
            return { status: 'unavailable' };
        }
    }
}
