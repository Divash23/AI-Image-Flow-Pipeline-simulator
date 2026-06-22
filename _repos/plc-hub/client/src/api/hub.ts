import axios from 'axios';

export interface HubStatus {
    timestamp: string;
    zeromq: {
        connected: boolean;
        address: string;
    };
    aggregator: {
        activeAggregations: number;
        componentIds: string[];
    };
    signalMapper: {
        systemState: string;
        activeComponents: number;
        lastResult: {
            componentId: string;
            overallState: string;
            totalProcessingTime: number;
            imageCount: number;
            defectCount: number;
        };
    };
    heartbeat: {
        currentValue: number;
    };
    enabledSignals: string[];
}

export async function fetchHubStatus(): Promise<HubStatus> {
    const { data } = await axios.get<HubStatus>('/debug/status');
    return data;
}

export async function injectSignal(path: string, value: unknown): Promise<void> {
    await axios.post('/api/hub/inject', { path, value });
}

export async function overrideSignal(path: string, value: unknown, active: boolean): Promise<void> {
    await axios.post('/api/hub/override', { path, value, active });
}

export interface Override {
    path: string;
    value: unknown;
    active: boolean;
}

export async function fetchOverrides(): Promise<Override[]> {
    const { data } = await axios.get<{ overrides: Override[] }>('/api/hub/overrides');
    return data.overrides;
}
