import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import * as winston from 'winston';

/**
 * Winston-based logger service
 */
@Injectable()
export class LoggerService implements NestLoggerService {
    private logger: winston.Logger;

    constructor() {
        const logLevel = process.env.HUB_LOG_LEVEL || process.env.LOG_LEVEL || 'debug';

        this.logger = winston.createLogger({
            level: logLevel,
            format: winston.format.combine(
                winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
                winston.format.errors({ stack: true }),
                winston.format.printf(({ level, message, timestamp, context, stack }) => {
                    const ctx = context ? `[${context}]` : '';
                    const stackTrace = stack ? `\n${stack}` : '';
                    return `${timestamp} ${level.toUpperCase().padEnd(7)} ${ctx} ${message}${stackTrace}`;
                }),
            ),
            transports: [
                new winston.transports.Console({
                    format: winston.format.combine(
                        winston.format.colorize({ all: true }),
                        winston.format.printf(({ level, message, timestamp, context, stack }) => {
                            const ctx = context ? `[${context}]` : '';
                            const stackTrace = stack ? `\n${stack}` : '';
                            return `${timestamp} ${level.padEnd(7)} ${ctx} ${message}${stackTrace}`;
                        }),
                    ),
                }),
            ],
        });
    }

    log(message: string, context?: string): void {
        this.logger.info(message, { context });
    }

    error(message: string, trace?: string, context?: string): void {
        this.logger.error(message, { context, stack: trace });
    }

    warn(message: string, context?: string): void {
        this.logger.warn(message, { context });
    }

    debug(message: string, context?: string): void {
        this.logger.debug(message, { context });
    }

    verbose(message: string, context?: string): void {
        this.logger.verbose(message, { context });
    }
}
