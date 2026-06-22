import type { TransformableInfo } from 'logform';
import { createLogger, format, Logger as WinstonLogger, transports } from 'winston';
import * as DailyRotateFile from 'winston-daily-rotate-file';

import { getConfiguration } from '../configuration';
import { CoreErrorLogTransport } from './core-error-log-transport';
import { LogLevels } from './log-levels';

const formatMessage = (info: TransformableInfo): string =>
    `${info['timestamp']} [${info.level}] ${info.message}`;
const formatError = (info: TransformableInfo): string =>
    `${formatMessage(info)}\n\n${info['stack']}\n`;
// Filter for loglevel over format
// https://github.com/winstonjs/winston/issues/614#issuecomment-405015322
const filterOnlyLevel = format(
    (info: TransformableInfo, filterForLevel: LogLevels): TransformableInfo | false =>
        info.level === filterForLevel ? info : false,
);

export class Logger {
    private static _instance: WinstonLogger | undefined;

    static getInstance(): WinstonLogger {
        if (!this._instance) {
            let consoleLogLevel = LogLevels.Info;
            let skipErrorUpload = false;
            try {
                consoleLogLevel = getConfiguration().logLevel;
                skipErrorUpload = getConfiguration().skipErrorUpload;
                // eslint-disable-next-line no-empty
            } catch (err) {}
            this._instance = createLogger({
                levels: {
                    [LogLevels.Error]: 0,
                    [LogLevels.Warn]: 1,
                    [LogLevels.Info]: 2,
                    [LogLevels.Event]: 3,
                    [LogLevels.Deletion]: 4,
                    [LogLevels.Debug]: 99,
                },
            });
            this._instance.add(
                new transports.Console({
                    level: consoleLogLevel,
                    format: format.combine(
                        format.timestamp(),
                        format.colorize({
                            colors: {
                                [LogLevels.Error]: 'red',
                                [LogLevels.Warn]: 'yellow',
                                [LogLevels.Info]: 'green',
                                [LogLevels.Event]: 'blue',
                                [LogLevels.Deletion]: 'grey',
                                [LogLevels.Debug]: 'cyan',
                            },
                        }),
                        format.printf((info: TransformableInfo) => {
                            if (info instanceof Error) {
                                return formatError(info);
                            } else {
                                return formatMessage(info);
                            }
                        }),
                    ),
                }),
            );
            this.addFileTransports(this._instance);
            if (!skipErrorUpload) {
                this._instance.add(
                    new CoreErrorLogTransport({
                        level: LogLevels.Error,
                    }),
                );
            }
        }
        return this._instance;
    }

    private static addFileTransports(logger: WinstonLogger) {
        const fileFormat = format.combine(
            format.timestamp(),
            format.printf((info: TransformableInfo) => {
                if (info instanceof Error) {
                    return formatError(info);
                } else {
                    return formatMessage(info);
                }
            }),
        );
        if (getConfiguration().errorLogFile) {
            logger.add(
                new DailyRotateFile({
                    level: LogLevels.Error,
                    dirname: getConfiguration().logFileDirectory,
                    filename: getConfiguration().errorLogFile,
                    format: fileFormat,
                    datePattern:
                        getConfiguration().errorLogFileRotation === 'daily'
                            ? 'YYYY-MM-DD'
                            : 'YYYY-MM-DD-HH',
                    maxFiles: getConfiguration().keepErrorLogFile,
                }),
            );
        }
        if (getConfiguration().debugLogFile) {
            logger.add(
                new DailyRotateFile({
                    level: LogLevels.Debug,
                    dirname: getConfiguration().logFileDirectory,
                    filename: getConfiguration().debugLogFile,
                    format: fileFormat,
                    datePattern:
                        getConfiguration().debugLogFileRotation === 'daily'
                            ? 'YYYY-MM-DD'
                            : 'YYYY-MM-DD-HH',
                    maxFiles: getConfiguration().keepDebugLogFile,
                }),
            );
        }
        if (getConfiguration().infoLogFile) {
            logger.add(
                new DailyRotateFile({
                    level: LogLevels.Info,
                    dirname: getConfiguration().logFileDirectory,
                    filename: getConfiguration().infoLogFile,
                    format: fileFormat,
                    datePattern:
                        getConfiguration().infoLogFileRotation === 'daily'
                            ? 'YYYY-MM-DD'
                            : 'YYYY-MM-DD-HH',
                    maxFiles: getConfiguration().keepInfoLogFile,
                }),
            );
        }
        if (getConfiguration().eventLogFile) {
            logger.add(
                new DailyRotateFile({
                    level: LogLevels.Event,
                    dirname: getConfiguration().logFileDirectory,
                    filename: getConfiguration().eventLogFile,
                    format: format.combine(filterOnlyLevel(LogLevels.Event), format.json()),
                    datePattern:
                        getConfiguration().eventLogFileRotation === 'daily'
                            ? 'YYYY-MM-DD'
                            : 'YYYY-MM-DD-HH',
                    maxFiles: getConfiguration().keepEventLogFile,
                }),
            );
        }
        if (getConfiguration().deletionLogFile) {
            logger.add(
                new DailyRotateFile({
                    level: LogLevels.Deletion,
                    dirname: getConfiguration().logFileDirectory,
                    filename: getConfiguration().deletionLogFile,
                    format: format.combine(filterOnlyLevel(LogLevels.Deletion), format.json()),
                    datePattern:
                        getConfiguration().deletionLogFileRotation === 'daily'
                            ? 'YYYY-MM-DD'
                            : 'YYYY-MM-DD-HH',
                    maxFiles: getConfiguration().keepDeletionLogFile,
                }),
            );
        }
    }
}
