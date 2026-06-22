import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import {
    TenantAzureCredentials,
    TenantModel,
    TenantProject,
    TenantSettings,
} from './interfaces/tenant.interface';

function trimSlash(url: string): string {
    return url.replace(/\/+$/, '');
}

@Injectable()
export class TenantClientService {
    private readonly logger = new Logger(TenantClientService.name);

    private makeClient(baseUrl: string, token?: string): AxiosInstance {
        return axios.create({
            baseURL: trimSlash(baseUrl),
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            timeout: 15000,
        });
    }

    async login(tenantUrl: string, username: string, password: string): Promise<string> {
        const client = this.makeClient(tenantUrl);
        const response = await client.post<{ data: string }>('/api/acl/v1/login', {
            username,
            password,
        });
        const token = response.data?.data;
        if (!token || typeof token !== 'string' || token.length === 0) {
            throw new Error('Login response does not contain a token');
        }
        this.logger.debug('Login successful');
        return token;
    }

    async fetchModels(tenantUrl: string, token: string): Promise<TenantModel[]> {
        const client = this.makeClient(tenantUrl, token);
        const response = await client.get<{ data: Array<Record<string, unknown>> }>(
            '/api/backend/models',
        );
        return (response.data?.data ?? []).map(model => ({
            uuid: model['uuid'] as string,
            name: model['name'] as string,
            epochs: (model['targetEpoch'] as number | null) ?? null,
            trainedEpochs: (model['trainedEpochs'] as number | null) ?? null,
            selectedEpoch: (model['selectedEpoch'] as number | null) ?? null,
        }));
    }

    async fetchLabels(
        tenantUrl: string,
        token: string,
    ): Promise<{
        labels: Record<string, string>;
        labelColors: Record<string, { color: string; textColor: string }>;
    }> {
        const client = this.makeClient(tenantUrl, token);
        const response = await client.get<{
            data: Array<{ id: number; label: string; color?: string }>;
        }>('/api/backend/options');
        const options = response.data?.data ?? [];
        const labels: Record<string, string> = {};
        const labelColors: Record<string, { color: string; textColor: string }> = {};
        for (const entry of options) {
            if (typeof entry.id === 'number' && typeof entry.label === 'string') {
                labels[String(entry.id)] = entry.label;
                if (entry.color) {
                    labelColors[entry.label] = {
                        color: `${entry.color}1A`,
                        textColor: entry.color,
                    };
                }
            }
        }
        this.logger.debug(`Fetched ${Object.keys(labels).length} labels from tenant options`);
        return { labels, labelColors };
    }

    async fetchSettings(tenantUrl: string, token: string): Promise<TenantSettings> {
        const client = this.makeClient(tenantUrl, token);
        const response = await client.get<{ data: Record<string, unknown> }>(
            '/api/backend/settings',
        );
        const settings = response.data?.data ?? {};
        return {
            azure: {
                accountName: (settings['azureAccountName'] as string | null) ?? null,
                accessKey: (settings['azureAccessKey'] as string | null) ?? null,
                containerName: (settings['containerName'] as string | null) ?? null,
                blobEndpoint: (settings['blobEndpoint'] as string | null) ?? null,
            },
            compressionQuality: (settings['compressionQuality'] as number | null) ?? null,
        };
    }

    async fetchCompression(tenantUrl: string, token: string): Promise<number | null> {
        const client = this.makeClient(tenantUrl, token);
        try {
            const response = await client.get<{ data: Record<string, unknown> }>(
                '/api/backend/settings/compression',
            );
            const quality = response.data?.data?.['compressionQuality'];
            return quality !== null && typeof quality !== 'undefined' ? (quality as number) : null;
        } catch (err) {
            if (axios.isAxiosError(err) && err.response?.status === 404) {
                return null;
            }
            throw err;
        }
    }

    async fetchProjects(tenantUrl: string, token: string): Promise<TenantProject[]> {
        const client = this.makeClient(tenantUrl, token);
        const response = await client.get<{ data: Array<Record<string, unknown>> }>(
            '/api/backend/projects/short-list',
        );
        return (response.data?.data ?? []).map(p => ({
            id: p['id'] as number,
            name: p['name'] as string,
        }));
    }

    buildAzureConnectionString(azure: TenantAzureCredentials): string | null {
        if (!azure.accountName || !azure.accessKey) return null;
        if (azure.blobEndpoint) {
            return `BlobEndpoint=${azure.blobEndpoint};AccountName=${azure.accountName};AccountKey=${azure.accessKey}`;
        }
        return `DefaultEndpointsProtocol=https;AccountName=${azure.accountName};AccountKey=${azure.accessKey};EndpointSuffix=core.windows.net`;
    }
}
