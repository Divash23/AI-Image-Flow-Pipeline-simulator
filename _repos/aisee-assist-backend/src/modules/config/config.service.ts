import { Injectable, Logger } from '@nestjs/common';
import * as dotenv from 'dotenv';
import * as dotenvExpand from 'dotenv-expand';
import * as Joi from 'joi';
import { switchEnv } from '../../shared/utils/switchEnv';

dotenvExpand.expand(dotenv.config());

type MigrationTransactionMode = 'all' | 'none' | 'each';

const CONFIG_SCHEMA = Joi.object({
    httpPort: Joi.number().integer().greater(0).required(),

    defaultLabels: Joi.object().keys({
        defect: Joi.string().required(),
        ok: Joi.string().required(),
    }),

    database: Joi.object().keys({
        host: Joi.string().required(),
        port: Joi.number().required(),
        user: Joi.string().required(),
        pass: Joi.string().required(),
        name: Joi.string().required(),
        ssl: Joi.boolean().required(),
        migrationTransactionMode: Joi.string().valid('all', 'none', 'each'),
    }),

    zeromq: Joi.object().keys({
        host: Joi.string().required(),
        port: Joi.number().required(),
        input: Joi.string().required(),
        inputCam: Joi.string().allow('').default(''),
        evcInput: Joi.string().required(),
        hubCommand: Joi.string().allow('').default(''),
        hubState: Joi.string().allow('').default(''),
    }),

    websocket: Joi.object().keys({
        cors: Joi.boolean().required(),
    }),

    redis: Joi.object().keys({
        url: Joi.string().required(),
        password: Joi.string().allow('').required(),
        port: Joi.number().required(),
    }),

    storage: Joi.object().keys({
        uploadDir: Joi.string().required(),
        resultsDir: Joi.string().required(),
        modelPath: Joi.string().required(),
        logoPath: Joi.string().allow('').default(''),
        flwImageDir: Joi.string().required(),
    }),

    features: Joi.object().keys({
        sendImage: Joi.boolean().required(),
        sendInspectionJson: Joi.boolean().required(),
    }),
    processE2eComponents: Joi.boolean().required(),

    totalComponentImages: Joi.number().integer().greater(0).default(1),

    cameras: Joi.array().items(Joi.string()),

    log: Joi.object().keys({
        level: Joi.string()
            .valid('trace', 'debug', 'info', 'warn', 'error', 'fatal')
            .required(),
        namespace: Joi.string().required(),
        logPath: Joi.string().allow(null).default(null),
    }),

    BCK_ZMQ_IMS: Joi.string(),

    oee: Joi.object().keys({
        maxTheoreticalComponentsPerHour: Joi.number().required(),
        trendPeriodCount: Joi.number().required(),
        trendPeriodType: Joi.string().valid('day', 'week', 'month').required(),
        productionTimeoutMinutes: Joi.number().required(),
        dailyTarget: Joi.number().required(),
        productionHours: Joi.object().keys({
            startHour: Joi.number().required(),
            endHour: Joi.number().required(),
        }),
    }),
    auth: Joi.object().keys({
        jwtSecret: Joi.string().required(),
        jwtExpiresIn: Joi.string().required(),
        defaultAdminUsername: Joi.string().required(),
    }),
    luminaApiUrl: Joi.string().uri().optional(),
    orchestratorSequences: Joi.array().items(Joi.string()).optional(),
    logger: Joi.object().unknown(true),
}).unknown(true);

@Injectable()
export class ConfigService {
    readonly logger = new Logger(ConfigService.name);
    readonly httpPort = Number(process.env.BCK_NET_SERVER_PORT) || 3000;
    private _bckLabelsMapping: Record<string, string> | null = null;

    get bckLabelsMapping(): Record<string, string> | null {
        return this._bckLabelsMapping;
    }

    setLabelsMapping(mapping: Record<string, string>): void {
        this._bckLabelsMapping = mapping;
    }

    readonly defaultLabels = {
        defect: (() => {
            if (process.env.BCK_DEFAULT_LABEL_DEFECT) {
                return process.env.BCK_DEFAULT_LABEL_DEFECT;
            }
            if (process.env.APP_DEFAULT_LABEL_DEFECT) {
                this.logger.warn(
                    'Warning: APP_DEFAULT_LABEL_DEFECT is deprecated and will be removed in the future. Use BCK_DEFAULT_LABEL_DEFECT instead.',
                );
                return process.env.APP_DEFAULT_LABEL_DEFECT;
            }
            return 'Defect';
        })(),
        ok: (() => {
            if (process.env.BCK_DEFAULT_LABEL_OK) {
                return process.env.BCK_DEFAULT_LABEL_OK;
            }
            if (process.env.APP_DEFAULT_LABEL_OK) {
                this.logger.warn(
                    'Warning: APP_DEFAULT_LABEL_OK is deprecated and will be removed in the future. Use BCK_DEFAULT_LABEL_OK instead.',
                );
                return process.env.APP_DEFAULT_LABEL_OK;
            }
            return 'Ok';
        })(),
    };

    readonly database = switchEnv(
        {
            testing: {
                host: process.env.APP_DB_TEST_HOST || 'localhost',
                port: Number(process.env.APP_DB_TEST_PORT) || 3307,
                user: process.env.APP_DB_TEST_USER || 'test',
                pass: process.env.APP_DB_TEST_PASS || 'test',
                name: process.env.APP_DB_TEST_NAME || 'test',
                ssl: false,
                migrationTransactionMode: (() => {
                    if (process.env.BCK_DB_MIGRATION_MODE) {
                        return process.env.BCK_DB_MIGRATION_MODE;
                    }
                    if (process.env.APP_DB_MIGRATION_MODE) {
                        this.logger.warn(
                            'Warning: APP_DB_MIGRATION_MODE is deprecated and will be removed in the future. Use BCK_DB_MIGRATION_MODE instead.',
                        );
                        return process.env.APP_DB_MIGRATION_MODE;
                    }
                    return 'all';
                })() as MigrationTransactionMode,
            },
        },
        {
            host: (() => {
                if (process.env.BCK_DB_HOST) {
                    return process.env.BCK_DB_HOST;
                }
                if (process.env.APP_DB_HOST) {
                    this.logger.warn(
                        'Warning: APP_DB_HOST is deprecated and will be removed in the future. Use BCK_DB_HOST instead.',
                    );
                    return process.env.APP_DB_HOST;
                }
                return 'db';
            })(),
            port: (() => {
                if (process.env.BCK_DB_PORT) {
                    return Number(process.env.BCK_DB_PORT);
                }
                if (process.env.APP_DB_PORT) {
                    this.logger.warn(
                        'Warning: APP_DB_PORT is deprecated and will be removed in the future. Use BCK_DB_PORT instead.',
                    );
                    return Number(process.env.APP_DB_PORT);
                }
                return 3306;
            })(),
            user: (() => {
                if (process.env.BCK_DB_USER) {
                    return process.env.BCK_DB_USER;
                }
                if (process.env.APP_DB_USER) {
                    this.logger.warn(
                        'Warning: APP_DB_USER is deprecated and will be removed in the future. Use BCK_DB_USER instead.',
                    );
                    return process.env.APP_DB_USER;
                }
                return 'app';
            })(),
            pass: (() => {
                if (process.env.BCK_DB_PASS) {
                    return process.env.BCK_DB_PASS;
                }
                if (process.env.APP_DB_PASS) {
                    this.logger.warn(
                        'Warning: APP_DB_PASS is deprecated and will be removed in the future. Use BCK_DB_PASS instead.',
                    );
                    return process.env.APP_DB_PASS;
                }
                return 'app';
            })(),
            name: (() => {
                if (process.env.BCK_DB_NAME) {
                    return process.env.BCK_DB_NAME;
                }
                if (process.env.APP_DB_NAME) {
                    this.logger.warn(
                        'Warning: APP_DB_NAME is deprecated and will be removed in the future. Use BCK_DB_NAME instead.',
                    );
                    return process.env.APP_DB_NAME;
                }
                return 'app';
            })(),
            ssl: false,
            migrationTransactionMode: (() => {
                if (process.env.BCK_DB_MIGRATION_MODE) {
                    return process.env.BCK_DB_MIGRATION_MODE;
                }
                if (process.env.APP_DB_MIGRATION_MODE) {
                    this.logger.warn(
                        'Warning: APP_DB_MIGRATION_MODE is deprecated and will be removed in the future. Use BCK_DB_MIGRATION_MODE instead.',
                    );
                    return process.env.APP_DB_MIGRATION_MODE;
                }
                return 'all';
            })() as MigrationTransactionMode,
        },
    );

    readonly zeromq = {
        host: (() => {
            if (process.env.BCK_ZEROMQ_HOST) {
                return process.env.BCK_ZEROMQ_HOST;
            }
            if (process.env.APP_ZEROMQ_HOST) {
                this.logger.warn(
                    'Warning: APP_ZEROMQ_HOST is deprecated and will be removed in the future. Use BCK_ZEROMQ_HOST instead.',
                );
                return process.env.APP_ZEROMQ_HOST;
            }
            return 'localhost';
        })(),
        port: (() => {
            if (process.env.BCK_ZEROMQ_PORT) {
                return Number(process.env.BCK_ZEROMQ_PORT);
            }
            if (process.env.APP_ZEROMQ_PORT) {
                this.logger.warn(
                    'Warning: APP_ZEROMQ_PORT is deprecated and will be removed in the future. Use BCK_ZEROMQ_PORT instead.',
                );
                return Number(process.env.APP_ZEROMQ_PORT);
            }
            return 5555;
        })(),
        input: process.env.BCK_ZMQ_INPUT || 'tcp://*:3333',
        inputCam: process.env.BCK_ZMQ_INPUT_CAM || '',
        evcInput: process.env.EVC_ZMQ_INPUT || '',
        hubCommand: process.env.BCK_ZMQ_HUB_COMMAND || 'tcp://localhost:5556', // REQ socket for sending commands to PLC Hub
        hubState: process.env.BCK_ZMQ_HUB_STATE || 'tcp://localhost:5557', // SUB socket for receiving signal states from PLC Hub
    };

    readonly websocket = {
        cors: (() => {
            if (process.env.BCK_WS_CORS) {
                return process.env.BCK_WS_CORS === 'true';
            }
            if (process.env.APP_WS_CORS) {
                this.logger.warn(
                    'Warning: APP_WS_CORS is deprecated and will be removed in the future. Use BCK_WS_CORS instead.',
                );
                return process.env.APP_WS_CORS === 'true';
            }
            return process.env.APP_WS_CORS === 'true';
        })(),
    };

    readonly redis = {
        url: (() => {
            if (process.env.BCK_REDIS_URL) {
                return process.env.BCK_REDIS_URL;
            }
            if (process.env.APP_REDIS_URL) {
                this.logger.warn(
                    'Warning: APP_REDIS_URL is deprecated and will be removed in the future. Use BCK_REDIS_URL instead.',
                );
                return process.env.APP_REDIS_URL;
            }
            return 'localhost';
        })(),
        password: (() => {
            // Use !== undefined to allow empty string (no password)
            if (process.env.BCK_REDIS_PASS !== undefined) {
                return process.env.BCK_REDIS_PASS;
            }
            if (process.env.APP_REDIS_PASS !== undefined) {
                this.logger.warn(
                    'Warning: APP_REDIS_PASS is deprecated and will be removed in the future. Use BCK_REDIS_PASS instead.',
                );
                return process.env.APP_REDIS_PASS;
            }
            return 'redis';
        })(),
        port: (() => {
            if (process.env.BCK_REDIS_PORT) {
                return Number(process.env.BCK_REDIS_PORT);
            }
            if (process.env.APP_REDIS_PORT) {
                this.logger.warn(
                    'Warning: APP_REDIS_PORT is deprecated and will be removed in the future. Use BCK_REDIS_PORT instead.',
                );
                return Number(process.env.APP_REDIS_PORT);
            }
            return 6379;
        })(),
    };

    readonly storage = {
        uploadDir: (() => {
            if (process.env.BCK_UPLOAD_DIR) {
                return process.env.BCK_UPLOAD_DIR;
            }
            if (process.env.APP_UPLOAD_DIR) {
                this.logger.warn(
                    'Warning: APP_UPLOAD_DIR is deprecated and will be removed in the future. Use BCK_UPLOAD_DIR instead.',
                );
                return process.env.APP_UPLOAD_DIR;
            }
            return 'uploads';
        })(),
        resultsDir: (() => {
            if (process.env.BCK_RESULTS_DIR) {
                return process.env.BCK_RESULTS_DIR;
            }
            if (process.env.APP_RESULTS_DIR) {
                this.logger.warn(
                    'Warning: APP_RESULTS_DIR is deprecated and will be removed in the future. Use BCK_RESULTS_DIR instead.',
                );
                return process.env.APP_RESULTS_DIR;
            }
            return 'results';
        })(),
        modelPath: (() => {
            if (process.env.BCK_MODEL_PATH) {
                return process.env.BCK_MODEL_PATH;
            }
            if (process.env.APP_MODEL_PATH) {
                this.logger.warn(
                    'Warning: APP_MODEL_PATH is deprecated and will be removed in the future. Use BCK_MODEL_PATH instead.',
                );
                return process.env.APP_MODEL_PATH;
            }
            return 'uploads/model.zip';
        })(),
        logoPath: (() => {
            if (process.env.BCK_LOGO_PATH) {
                return process.env.BCK_LOGO_PATH;
            }
            if (process.env.APP_LOGO_PATH) {
                this.logger.warn(
                    'Warning: APP_LOGO_PATH is deprecated and will be removed in the future. Use BCK_LOGO_PATH instead.',
                );
                return process.env.APP_LOGO_PATH;
            }
            return '';
        })(),
        flwImageDir: process.env.BCK_FLW_IMAGE_DIR || '/images',
    };

    readonly features = {
        sendImage: process.env.BCK_SEND_IMAGE === 'true',
        sendInspectionJson: process.env.BCK_SEND_INSPECTION_JSON === 'true',
    };
    readonly processE2eComponents =
        process.env.BCK_PROCESS_E2E_COMPONENTS === 'true';

    readonly totalComponentImages = Number(
        (() => {
            if (process.env.BCK_TOTAL_COMPONENT_IMAGES) {
                return process.env.BCK_TOTAL_COMPONENT_IMAGES;
            }

            this.logger.warn(
                'Warning: APP_TOTAL_COMPONENT_IMAGES is deprecated and will be removed in the future. Use BCK_TOTAL_COMPONENT_IMAGES instead.',
            );
            return process.env.APP_TOTAL_COMPONENT_IMAGES;
        })(),
    );

    readonly cameras = this.parseCameraConfig();

    readonly log = {
        level: (process.env.LOG_LEVEL || 'info') as
            | 'trace'
            | 'debug'
            | 'info'
            | 'warn'
            | 'error'
            | 'fatal',
        namespace: 'aisee-assist',
        logPath: (() => {
            if (process.env.BCK_LOG_PATH) {
                return process.env.BCK_LOG_PATH;
            }
            if (process.env.APP_LOG_PATH) {
                this.logger.warn(
                    'Warning: APP_LOG_PATH is deprecated and will be removed in the future. Use BCK_LOG_PATH instead.',
                );
            }
            return process.env.APP_LOG_PATH;
        })(),
    };

    readonly BCK_ZMQ_IMS = process.env.BCK_ZMQ_IMS;

    readonly oee = {
        maxTheoreticalComponentsPerHour:
            Number(process.env.OEE_MAX_THEORETICAL_COMPONENTS_PER_HOUR) || 100,
        trendPeriodCount: Number(process.env.OEE_TREND_PERIOD_COUNT) || 6,
        trendPeriodType: process.env.OEE_TREND_PERIOD_TYPE || 'week', // day, week, month
        productionTimeoutMinutes:
            Number(process.env.OEE_PRODUCTION_TIMEOUT) || 1,
        dailyTarget: Number(process.env.OEE_DAILY_TARGET) || 1500,
        productionHours: {
            startHour: Number(process.env.OEE_PRODUCTION_START_HOUR) || 6,
            endHour: Number(process.env.OEE_PRODUCTION_END_HOUR) || 17,
        },
    };

    readonly luminaApiUrl: string | undefined =
        process.env.LUMINA_API_URL || undefined;

    readonly engineUrl: string =
        process.env.BCK_ENGINE_URL || 'http://engine:8183';

    // Fallback sequences when Lumina is unavailable (comma-separated)
    readonly orchestratorSequences: string[] = (() => {
        const env = process.env.BCK_ORCHESTRATOR_SEQUENCES;
        if (env?.trim()) {
            return env
                .split(',')
                .map(s => s.trim())
                .filter(Boolean);
        }
        return []; // No default sequences - must be configured or use Lumina
    })();

    // Auth configuration
    readonly auth = {
        jwtSecret:
            process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production',
        jwtExpiresIn: process.env.JWT_EXPIRATION_TIME || '7d',
        defaultAdminUsername: process.env.ADMIN_USERNAME || 'ai.see',
    };

    private parseCameraConfig(): string[] {
        const logger = new Logger(ConfigService.name);
        const cameras: string[] = [];

        let index = 0;
        while (true) {
            const cameraAddress = process.env[`APP_CAMERA_${index}_ADDRESS`];

            if (!cameraAddress) {
                break;
            }

            cameras.push(cameraAddress);
            logger.log(
                `Configured camera ${index} with address: ${cameraAddress}`,
            );

            index++;
        }

        if (cameras.length === 0) {
            logger.warn('No cameras configured through environment variables');
        } else {
            logger.log(`Total cameras configured: ${cameras.length}`);
        }

        return cameras;
    }
}

// Validate configuration
Joi.assert(new ConfigService(), CONFIG_SCHEMA, 'Invalid configuration');
