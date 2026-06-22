import {
    Injectable,
    Logger,
    OnModuleInit,
    OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '../config/config.service';

export interface DiscoveredCamera {
    cameraId: string;
    cameraIp?: string;
    status: string;
    state?: number;
    model?: string;
    vendor?: string;
    connected: boolean;
    lastStatusUpdate?: number;
    websocketClients?: number;
}

interface LuminaCamera {
    cameraId: string;
    cameraIp?: string;
    status: string;
    state: number;
    model?: string;
    vendor?: string;
    connected: boolean;
    websocketClients: number;
}

@Injectable()
export class CameraDiscoveryService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(CameraDiscoveryService.name);
    private discoveredCameras: Map<string, DiscoveredCamera> = new Map();
    private discoveryInterval?: NodeJS.Timeout;
    private readonly luminaApiUrl: string | undefined;

    constructor(private readonly configService: ConfigService) {
        this.luminaApiUrl = this.configService.luminaApiUrl;
        if (this.luminaApiUrl) {
            this.logger.log(
                `Using Lumina API for camera discovery: ${this.luminaApiUrl}`,
            );
        } else {
            this.logger.warn(
                'LUMINA_API_URL not set - camera discovery disabled',
            );
        }
    }

    async onModuleInit() {
        if (!this.luminaApiUrl) {
            this.logger.warn(
                'Skipping camera discovery initialization - LUMINA_API_URL not configured',
            );
            return;
        }
        this.logger.log('Initializing camera discovery service');
        // Start periodic discovery
        this.startPeriodicDiscovery();
        // Do an initial discovery
        await this.discoverCameras();
    }

    async onModuleDestroy() {
        this.logger.log('Shutting down camera discovery service');
        if (this.discoveryInterval) {
            clearInterval(this.discoveryInterval);
        }
    }

    /**
     * Starts periodic discovery of cameras
     */
    private startPeriodicDiscovery() {
        // Discover cameras every 10 seconds
        this.discoveryInterval = setInterval(async () => {
            try {
                await this.discoverCameras();
            } catch (error) {
                this.logger.error(
                    `Error during periodic discovery: ${(error as Error).message}`,
                );
            }
        }, 10000);
    }

    /**
     * Discovers active cameras via Lumina REST API.
     */
    async discoverCameras(): Promise<DiscoveredCamera[]> {
        if (!this.luminaApiUrl) {
            return Array.from(this.discoveredCameras.values());
        }

        try {
            const response = await fetch(
                `${this.luminaApiUrl}/api/integration/cameras`,
            );

            if (!response.ok) {
                throw new Error(
                    `Lumina API returned ${response.status}: ${response.statusText}`,
                );
            }

            const cameras: LuminaCamera[] = await response.json();

            // Update discovered cameras map
            const foundCameraIds = new Set<string>();

            for (const camera of cameras) {
                foundCameraIds.add(camera.cameraId);

                const discoveredCamera: DiscoveredCamera = {
                    cameraId: camera.cameraId,
                    cameraIp: camera.cameraIp,
                    status: camera.status,
                    state: camera.state,
                    model: camera.model,
                    vendor: camera.vendor,
                    connected: camera.connected,
                    lastStatusUpdate: Date.now(),
                    websocketClients: camera.websocketClients,
                };

                this.discoveredCameras.set(camera.cameraId, discoveredCamera);
            }

            // Remove cameras that are no longer reported
            for (const cameraId of this.discoveredCameras.keys()) {
                if (!foundCameraIds.has(cameraId)) {
                    this.logger.log(
                        `Camera ${cameraId} no longer reported by Lumina, removing`,
                    );
                    this.discoveredCameras.delete(cameraId);
                }
            }

            return Array.from(this.discoveredCameras.values());
        } catch (error) {
            this.logger.error(
                `Failed to discover cameras via Lumina API: ${(error as Error).message}`,
            );
            // Return existing discovered cameras on error
            return Array.from(this.discoveredCameras.values());
        }
    }

    /**
     * Gets all currently discovered active cameras
     */
    getDiscoveredCameras(): DiscoveredCamera[] {
        return Array.from(this.discoveredCameras.values());
    }

    /**
     * Gets a specific camera by ID
     */
    getCameraById(cameraId: string): DiscoveredCamera | undefined {
        return this.discoveredCameras.get(cameraId);
    }

    /**
     * Get the Lumina API URL
     */
    getLuminaApiUrl(): string | undefined {
        return this.luminaApiUrl;
    }
}
