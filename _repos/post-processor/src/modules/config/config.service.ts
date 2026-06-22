import { Injectable, Logger } from '@nestjs/common';
import * as dotenv from 'dotenv';
import * as dotenvExpand from 'dotenv-expand';
import * as Joi from 'joi';
import { switchEnv } from '../../../utils/switchEnv';

dotenvExpand.expand(dotenv.config());

type MigrationTransactionMode = 'all' | 'none' | 'each';

const CONFIG_SCHEMA = Joi.object({
  zeromq: Joi.object().keys({
    // ZeroMQ configuration
    input: Joi.string().required(), // Input socket binding address
    output: Joi.string().required(), // Output socket connection address
    timeout: Joi.number().default(5000),
  }),

  processing: Joi.object().keys({
    confidenceThreshold: Joi.number().min(0).max(2).required(),
    captureIdConfidenceThresholdMapping: Joi.object()
      .pattern(Joi.string(), Joi.number())
      .default({}),
  }),

  recipe: Joi.object().keys({
    factoryRecipesPath: Joi.string().required(),
    customRecipesPath: Joi.string().allow('', null),
    factoryProfilesPath: Joi.string().required(),
    customProfilesPath: Joi.string().allow('', null),
  }),

  redis: Joi.object().keys({
    url: Joi.string().required(),
    port: Joi.number().required(),
    password: Joi.string().allow('', null),
    publish_results: Joi.boolean().default(true),
  }),

  threshold: Joi.object().keys({
    redisKeyPrefix: Joi.string().default('threshold:override:'),
    redisChannel: Joi.string().default('threshold:config:changed'),
  }),

  labelsMapping: Joi.object().pattern(Joi.string(), Joi.string()).default({}),

  log: Joi.object().keys({
    level: Joi.string()
      .valid('trace', 'debug', 'info', 'warn', 'error', 'fatal')
      .required(),
    namespace: Joi.string().required(),
    logPath: Joi.string().allow(null).default(null),
  }),

  logger: Joi.object().unknown(true),

  database: Joi.object().keys({
    host: Joi.string().required(),
    port: Joi.number().required(),
    user: Joi.string().required(),
    pass: Joi.string().required(),
    name: Joi.string().required(),
    ssl: Joi.boolean().required(),
    migrationTransactionMode: Joi.string().valid('all', 'none', 'each'),
  }),
});

@Injectable()
export class ConfigService {
  private readonly logger = new Logger(ConfigService.name);

  readonly processing = {
    confidenceThreshold: Number(process.env.PP_CONFIDENCE_THRESHOLD) || 0.5,
    captureIdConfidenceThresholdMapping: process.env
      .PP_THRESHOLD_CAPTURE_IDS_MAPPING
      ? JSON.parse(process.env.PP_THRESHOLD_CAPTURE_IDS_MAPPING)
      : {},
  };

  readonly recipe = {
    factoryRecipesPath:
      process.env.PP_FACTORY_RECIPES_PATH || '/data/recipes/factory',
    customRecipesPath:
      process.env.PP_CUSTOM_RECIPES_PATH || '/data/recipes/custom',
    factoryProfilesPath:
      process.env.PP_FACTORY_PROFILES_PATH || '/data/profiles/factory',
    customProfilesPath:
      process.env.PP_CUSTOM_PROFILES_PATH || '/data/profiles/custom',
  };

  readonly zeromq = {
    // ZeroMQ configuration
    input: process.env.PP_ZMQ_INPUT as string,
    output: process.env.PP_ZMQ_OUTPUT as string,
    timeout: Number(process.env.PP_ZEROMQ_TIMEOUT) || 5000,
  };

  readonly redis = {
    url: process.env.PP_REDIS_URL || 'redis',
    port: Number(process.env.PP_REDIS_PORT) || 6379,
    password: process.env.PP_REDIS_PASSWORD || '',
    publish_results: this.parseBoolean(
      process.env.PP_REDIS_PUBLISH_RESULTS,
      true,
    ),
  };

  readonly threshold = {
    redisKeyPrefix:
      process.env.PP_THRESHOLD_REDIS_KEY_PREFIX || 'threshold:override:',
    redisChannel:
      process.env.PP_THRESHOLD_REDIS_CHANNEL || 'threshold:config:changed',
  };

  readonly labelsMapping: Record<string, string> = process.env
    .BCK_LABELS_MAPPING
    ? JSON.parse(process.env.BCK_LABELS_MAPPING)
    : {};

  readonly database = switchEnv(
    {
      testing: {
        host: process.env.PP_DB_HOST || 'localhost',
        port: Number(process.env.PP_DB_PORT) || 3307,
        user: process.env.PP_DB_USER || 'test',
        pass: process.env.PP_DB_PASS || 'test',
        name: process.env.PP_DB_NAME || 'test',
        ssl: false,
        migrationTransactionMode: (process.env.PP_DB_MIGRATION_MODE ||
          'all') as MigrationTransactionMode,
      },
    },
    {
      host: process.env.PP_DB_HOST || 'db',
      port: Number(process.env.PP_DB_PORT) || 3306,
      user: process.env.PP_DB_USER || 'app',
      pass: process.env.PP_DB_PASS || 'app',
      name: process.env.PP_DB_NAME || 'app',
      ssl: false,
      migrationTransactionMode: (process.env.PP_DB_MIGRATION_MODE ||
        'all') as MigrationTransactionMode,
    },
  );

  readonly log = {
    level: (process.env.PP_LOG_LEVEL || 'info') as
      | 'trace'
      | 'debug'
      | 'info'
      | 'warn'
      | 'error'
      | 'fatal',
    namespace: 'post-processor',
    logPath: process.env.PP_LOG_PATH,
  };

  constructor() {
    this.logger.log('Configuration initialized');
    this.validateConfig();
  }

  private validateConfig() {
    try {
      Joi.assert(this, CONFIG_SCHEMA, 'Invalid configuration');
      this.logger.log('Configuration validated successfully');
    } catch (error) {
      this.logger.error(
        `Configuration validation failed: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  /**
   * Parse a string to boolean with a default value
   */
  private parseBoolean(
    value: string | undefined,
    defaultValue: boolean,
  ): boolean {
    if (value === undefined) {
      return defaultValue;
    }
    return value.toLowerCase() === 'true';
  }
}
