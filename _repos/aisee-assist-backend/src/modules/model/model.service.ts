import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import { DockerService } from '../docker/docker.service';
import { promises as fs } from 'fs';
import { join } from 'path';

@Injectable()
export class ModelService {
    private readonly logger = new Logger(ModelService.name);
    private readonly engineContainerName = 'engine';

    constructor(
        private readonly configService: ConfigService,
        private readonly dockerService: DockerService,
    ) {}

    async saveModel(file: Express.Multer.File): Promise<void> {
        const modelPath = this.configService.storage.modelPath;
        const modelDir = join(process.cwd(), modelPath, '..');

        this.logger.log(
            `Saving model file ${file.originalname} to ${modelPath}`,
        );

        try {
            // Ensure the model directory exists
            await fs.mkdir(modelDir, { recursive: true });

            // Save the model file
            this.logger.debug(`Writing model file to: ${modelPath}`);
            await fs.writeFile(modelPath, file.buffer);

            this.logger.log(
                `Successfully saved model file ${file.originalname}`,
            );

            // Restart the engine container to reload the model
            this.logger.log('Restarting engine container to reload the model');
            await this.dockerService.restartContainer(this.engineContainerName);
            this.logger.log('Engine container successfully restarted');
        } catch (error) {
            this.logger.error(
                `Failed to save model file: ${(error as Error).message}`,
                (error as Error).stack,
            );
            throw error;
        }
    }
}
