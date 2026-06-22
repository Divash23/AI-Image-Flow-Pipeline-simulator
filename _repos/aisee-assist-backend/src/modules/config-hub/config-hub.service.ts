import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import axios, { AxiosError } from 'axios';
import { SetSourceDto } from './dto/set-source.dto';

@Injectable()
export class ConfigHubService {
    private readonly logger = new Logger(ConfigHubService.name);
    private readonly baseUrl: string;

    constructor() {
        this.baseUrl = (
            process.env['CONFIG_HUB_URL'] ?? 'http://localhost:4010'
        ).replace(/\/+$/, '');
    }

    async getStatus(): Promise<unknown> {
        return this.get('/api/v1/status');
    }

    async getSource(): Promise<unknown> {
        return this.get('/api/v1/source');
    }

    async setSource(dto: SetSourceDto): Promise<unknown> {
        return this.request('PUT', '/api/v1/source', dto);
    }

    async triggerRefetch(): Promise<unknown> {
        return this.request('POST', '/api/v1/refetch');
    }

    async getProjects(): Promise<unknown> {
        return this.get('/api/v1/projects');
    }

    async getModels(): Promise<unknown> {
        return this.get('/api/v1/models');
    }

    async setLabels(labels: Record<string, string>): Promise<unknown> {
        return this.request('PUT', '/api/v1/labels', labels);
    }

    async getHiddenLabels(): Promise<unknown> {
        return this.get('/api/v1/hidden-labels');
    }

    async setHiddenLabels(hiddenLabels: string[]): Promise<unknown> {
        return this.request('PUT', '/api/v1/hidden-labels', hiddenLabels);
    }

    async getRedisPayload(): Promise<unknown> {
        const payload = (await this.get('/api/v1/redis-payload')) as {
            uploader: {
                azureConnectionString?: string | null;
                bearerToken?: string;
            } | null;
            labels: Record<string, string> | null;
        };
        if (payload?.uploader?.azureConnectionString) {
            payload.uploader.azureConnectionString =
                payload.uploader.azureConnectionString.replace(
                    /AccountKey=[^;]+/,
                    'AccountKey=***',
                );
        }
        return payload;
    }

    private async get(path: string): Promise<unknown> {
        return this.request('GET', path);
    }

    private async request(
        method: string,
        path: string,
        body?: unknown,
    ): Promise<unknown> {
        try {
            const response = await axios.request({
                method,
                url: `${this.baseUrl}${path}`,
                data: body,
                timeout: 15000,
            });
            return response.data;
        } catch (err) {
            const axiosErr = err as AxiosError;
            this.logger.error(
                `Config hub request ${method} ${path} failed: ${axiosErr.message}`,
            );
            const status = axiosErr.response?.status ?? HttpStatus.BAD_GATEWAY;
            const message =
                (axiosErr.response?.data as Record<string, unknown>)?.message ??
                axiosErr.message;
            throw new HttpException(
                { message, error: 'Config hub error' },
                status,
            );
        }
    }
}
