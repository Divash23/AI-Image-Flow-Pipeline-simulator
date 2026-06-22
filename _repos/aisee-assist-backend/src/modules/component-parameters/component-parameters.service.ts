import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import {
    ParameterSchema,
    ParameterValues,
} from './interfaces/parameter.interface';
import { ValidationResult } from './dto/validation-result.dto';
import { ComponentParametersSchemaEntity } from './component-parameters-schema.entity';

@Injectable()
export class ComponentParametersService implements OnModuleInit {
    private readonly logger = new Logger(ComponentParametersService.name);
    private schema: ParameterSchema = { enabled: false, parameters: [] };
    private activeParameters: ParameterValues | null = null;

    constructor(
        @InjectRepository(ComponentParametersSchemaEntity)
        private readonly schemaRepository: Repository<ComponentParametersSchemaEntity>,
    ) {}

    async onModuleInit(): Promise<void> {
        await this.loadSchema();
    }

    private async getLatestRecord(): Promise<ComponentParametersSchemaEntity | null> {
        return this.schemaRepository.findOne({
            where: {},
            order: { id: 'DESC' },
        });
    }

    private async loadSchema(): Promise<void> {
        try {
            // Try loading from DB first
            const record = await this.getLatestRecord();

            if (record) {
                this.schema = record.schema as ParameterSchema;
                this.activeParameters =
                    (record.activeParameters as ParameterValues | null) ?? null;
                this.logger.log(
                    `Loaded parameter schema from DB with ${this.schema.parameters.length} parameters`,
                );
                if (this.activeParameters) {
                    this.logger.log(
                        `Loaded active parameters from DB: ${JSON.stringify(this.activeParameters)}`,
                    );
                }
                return;
            }

            // Fallback: load from file (migration path for existing deployments)
            const schemaPath = path.join(
                process.cwd(),
                'component-parameters.json',
            );
            if (fs.existsSync(schemaPath)) {
                const schemaData = fs.readFileSync(schemaPath, 'utf-8');
                this.schema = JSON.parse(schemaData);
                this.logger.log(
                    `Loaded parameter schema from file (migrating to DB) with ${this.schema.parameters.length} parameters`,
                );
                // Migrate file to DB
                await this.saveSchema(this.schema);
                return;
            }

            this.logger.warn('Parameter schema not found, parameters disabled');
            this.schema = { enabled: false, parameters: [] };
        } catch (error) {
            this.logger.error('Failed to load parameter schema:', error);
            this.schema = { enabled: false, parameters: [] };
        }
    }

    async getSchema(): Promise<ParameterSchema> {
        return this.schema;
    }

    async saveSchema(schema: ParameterSchema): Promise<void> {
        // Upsert: update existing record or create new one
        const existing = await this.getLatestRecord();

        if (existing) {
            await this.schemaRepository.update(existing.id, {
                schema: schema as unknown as object,
            });
        } else {
            await this.schemaRepository.insert({
                schema: schema as unknown as object,
            });
        }

        this.schema = schema;
        this.logger.log(
            `Saved parameter schema with ${schema.parameters.length} parameters`,
        );
    }

    async validateParameters(
        values: ParameterValues,
    ): Promise<ValidationResult> {
        const errors: string[] = [];

        if (!this.schema.enabled) {
            return { valid: true, errors: [] };
        }

        for (const param of this.schema.parameters) {
            const value = values[param.id];

            if (value === undefined || value === null || value === '') {
                if (param.required) {
                    errors.push(`${param.label} is required`);
                }
                continue;
            }

            if (param.type === 'number' && typeof value !== 'number') {
                errors.push(`${param.label} must be a number`);
            }

            if (
                param.type === 'dropdown' &&
                param.options &&
                !param.options.includes(value as string)
            ) {
                errors.push(
                    `${param.label} must be one of: ${param.options.join(', ')}`,
                );
            }
        }

        return {
            valid: errors.length === 0,
            errors,
        };
    }

    async submitActiveParameters(
        parameters: ParameterValues,
    ): Promise<ParameterValues> {
        await this.saveActiveParameters(parameters);
        this.activeParameters = parameters;
        this.logger.log(
            `Active parameters set: ${JSON.stringify(this.activeParameters)}`,
        );
        return this.activeParameters;
    }

    getActiveParameters(): ParameterValues | null {
        return this.activeParameters;
    }

    private async saveActiveParameters(
        parameters: ParameterValues,
    ): Promise<void> {
        const existing = await this.getLatestRecord();

        if (existing) {
            await this.schemaRepository.update(existing.id, {
                activeParameters: parameters as unknown as object,
            });
            return;
        }

        await this.schemaRepository.insert({
            schema: this.schema as unknown as object,
            activeParameters: parameters as unknown as object,
        });
    }
}
