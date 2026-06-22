import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as Docker from 'dockerode';

@Injectable()
export class DockerService implements OnModuleInit {
    private docker!: Docker;
    private readonly logger = new Logger(DockerService.name);

    async onModuleInit() {
        try {
            this.logger.log('Initializing Docker client');
            this.docker = new Docker();

            // Test the connection
            await this.docker.ping();
            this.logger.log('Docker client initialized successfully');
        } catch (error) {
            this.logger.error(
                `Failed to initialize Docker client: ${(error as Error).message}`,
                (error as Error).stack,
            );
            throw error;
        }
    }

    async restartContainer(containerName: string): Promise<void> {
        try {
            this.logger.log(
                `Attempting to restart container: ${containerName}`,
            );

            const container = this.docker.getContainer(containerName);

            // Check if container exists and is running
            const containerInfo = await container.inspect();
            if (!containerInfo.State.Running) {
                throw new Error(`Container ${containerName} is not running`);
            }

            // Restart the container
            await container.restart();
            this.logger.log(
                `Successfully restarted container: ${containerName}`,
            );
        } catch (error) {
            this.logger.error(
                `Failed to restart container ${containerName}: ${(error as Error).message}`,
                (error as Error).stack,
            );
            throw error;
        }
    }

    /**
     * Lists running containers matching a name pattern
     * @param namePattern Pattern to match container names (e.g., 'genicam-adapter', 'shotgun-adapter')
     * @returns Array of container information including name and environment variables
     */
    async listRunningContainers(namePattern?: string): Promise<
        Array<{
            id: string;
            name: string;
            image: string;
            env: Record<string, string>;
        }>
    > {
        try {
            const containers = await this.docker.listContainers({
                all: false, // Only running containers
            });

            const result = [];

            for (const containerInfo of containers) {
                const containerName =
                    containerInfo.Names[0]?.replace(/^\//, '') || '';

                // Filter by name pattern if provided
                if (
                    namePattern &&
                    !containerName
                        .toLowerCase()
                        .includes(namePattern.toLowerCase())
                ) {
                    continue;
                }

                // Get detailed container info to access environment variables
                const container = this.docker.getContainer(containerInfo.Id);
                const detailedInfo = await container.inspect();

                // Parse environment variables from array format to object
                const env: Record<string, string> = {};
                if (detailedInfo.Config.Env) {
                    for (const envVar of detailedInfo.Config.Env) {
                        const [key, ...valueParts] = envVar.split('=');
                        env[key] = valueParts.join('=');
                    }
                }

                result.push({
                    id: containerInfo.Id,
                    name: containerName,
                    image: containerInfo.Image,
                    env,
                });
            }

            return result;
        } catch (error) {
            this.logger.error(
                `Failed to list running containers: ${(error as Error).message}`,
                (error as Error).stack,
            );
            throw error;
        }
    }
}
