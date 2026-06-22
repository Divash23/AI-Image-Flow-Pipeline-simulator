import { Injectable, Logger } from '@nestjs/common';
import { switchEnv } from '../../shared/utils/switchEnv';

@Injectable()
export class ExternalApiConfigService {
    readonly logger = new Logger(ExternalApiConfigService.name);
    readonly database = switchEnv(
        {
            testing: {
                host: process.env.EXTERNAL_API_DB_TEST_HOST || 'localhost',
                port: Number(process.env.EXTERNAL_API_DB_TEST_PORT) || 3307,
                user: process.env.EXTERNAL_API_DB_TEST_USER || 'test',
                pass: process.env.EXTERNAL_API_DB_TEST_PASS || 'test',
                name: process.env.EXTERNAL_API_DB_TEST_NAME || 'test',
                ssl: false,
            },
        },
        {
            host: (() => {
                if (process.env.EXTERNAL_API_DB_HOST) {
                    return process.env.EXTERNAL_API_DB_HOST;
                }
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
                if (process.env.EXTERNAL_API_DB_PORT) {
                    return Number(process.env.EXTERNAL_API_DB_PORT);
                }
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
                if (process.env.EXTERNAL_API_DB_USER) {
                    return process.env.EXTERNAL_API_DB_USER;
                }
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
                if (process.env.EXTERNAL_API_DB_PASS) {
                    return process.env.EXTERNAL_API_DB_PASS;
                }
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
                if (process.env.EXTERNAL_API_DB_NAME) {
                    return process.env.EXTERNAL_API_DB_NAME;
                }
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
        },
    );
}
