import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { ConfigHubData } from './interfaces/config-hub-data.interface';

@Injectable()
export class StorageService implements OnModuleInit {
    private readonly logger = new Logger(StorageService.name);
    private readonly filePath: string;
    private readonly tmpPath: string;

    constructor() {
        this.filePath = process.env.CONFIG_DATA_PATH ?? '/data/config.json';
        this.tmpPath = `${this.filePath}.tmp`;
    }

    onModuleInit() {
        const dir = path.dirname(this.filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        this.logger.log(`Storage using file: ${this.filePath}`);
    }

    read(): ConfigHubData {
        if (!fs.existsSync(this.filePath)) {
            return {};
        }
        try {
            const raw = fs.readFileSync(this.filePath, 'utf8');
            return JSON.parse(raw) as ConfigHubData;
        } catch (err) {
            this.logger.error(`Failed to read config file: ${err}`);
            return {};
        }
    }

    write(data: ConfigHubData): void {
        try {
            fs.writeFileSync(this.tmpPath, JSON.stringify(data, null, 2), 'utf8');
            fs.renameSync(this.tmpPath, this.filePath);
        } catch (err) {
            this.logger.error(`Failed to write config file: ${err}`);
            throw err;
        }
    }

    update(partial: Partial<ConfigHubData>): ConfigHubData {
        const current = this.read();
        const updated = { ...current, ...partial };
        this.write(updated);
        return updated;
    }
}
