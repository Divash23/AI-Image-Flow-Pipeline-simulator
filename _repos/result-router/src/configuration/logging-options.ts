import { LogLevels } from '../logger/log-levels';
import { OptionsOf } from './options-of';

export interface ILoggingOptions {
    logLevel: LogLevels;
    skipErrorUpload: boolean;
    logFileDirectory: string;
    deletionLogFile?: string;
    eventLogFile?: string;
    errorLogFile?: string;
    debugLogFile?: string;
    infoLogFile?: string;
    errorLogFileRotation: 'daily' | 'hourly';
    debugLogFileRotation: 'daily' | 'hourly';
    infoLogFileRotation: 'daily' | 'hourly';
    eventLogFileRotation: 'daily' | 'hourly';
    deletionLogFileRotation: 'daily' | 'hourly';
    keepErrorLogFile: string;
    keepDebugLogFile: string;
    keepInfoLogFile: string;
    keepEventLogFile: string;
    keepDeletionLogFile: string;
}

export const loggingYargsOptions: OptionsOf<ILoggingOptions> = {
    logLevel: {
        description: 'The log-level of the service.',
        type: 'string',
        default: LogLevels.Info,
        choices: [LogLevels.Debug, LogLevels.Error, LogLevels.Info, LogLevels.Warn],
    },
    logFileDirectory: {
        description: 'The directory where the log files are stored.',
        type: 'string',
        default: './logs/',
    },
    deletionLogFile: {
        description: 'If set deleted images will be logged will be written to this file.',
        type: 'string',
    },
    eventLogFile: {
        description: 'If set the event log will be written to this file.',
        type: 'string',
        default: 'events.%DATE%.log',
    },
    errorLogFile: {
        description:
            'If set the error log will be written to this file. Use %DATE% as placeholder for the date.',
        type: 'string',
        default: 'error.%DATE%.log',
    },
    debugLogFile: {
        description:
            'If set the debug log will be written to this file. Use %DATE% as placeholder for the date.',
        type: 'string',
        defaultDescription: 'disabled',
    },
    infoLogFile: {
        description:
            'If set the info log will be written to this file. Use %DATE% as placeholder for the date.',
        type: 'string',
        default: 'info.%DATE%.log',
    },
    errorLogFileRotation: {
        description: 'The rotation of the error log file.',
        type: 'string',
        default: <const>'daily',
        choices: <Array<'daily' | 'hourly'>>['daily', 'hourly'],
    },
    debugLogFileRotation: {
        description: 'The rotation of the debug log file.',
        type: 'string',
        default: <const>'hourly',
        choices: <Array<'daily' | 'hourly'>>['daily', 'hourly'],
    },
    infoLogFileRotation: {
        description: 'The rotation of the info log file.',
        type: 'string',
        default: <const>'daily',
        choices: <Array<'daily' | 'hourly'>>['daily', 'hourly'],
    },
    eventLogFileRotation: {
        description: 'The rotation of the event log file.',
        type: 'string',
        default: <const>'daily',
        choices: <Array<'daily' | 'hourly'>>['daily', 'hourly'],
    },
    deletionLogFileRotation: {
        description: 'The rotation of the deletion log file.',
        type: 'string',
        default: <const>'hourly',
        choices: <Array<'daily' | 'hourly'>>['daily', 'hourly'],
    },
    keepErrorLogFile: {
        description: `Maximum number of error-logs to keep. If not set, no logs will be removed. This can be a number of files or number of days. If using days, add 'd' as the suffix.`,
        type: 'string',
        default: '7d',
    },
    keepDebugLogFile: {
        description: `Maximum number of debug-logs to keep. If not set, no logs will be removed. This can be a number of files or number of days. If using days, add 'd' as the suffix.`,
        type: 'string',
        default: '1d',
    },
    keepInfoLogFile: {
        description: `Maximum number of info-logs to keep. If not set, no logs will be removed. This can be a number of files or number of days. If using days, add 'd' as the suffix.`,
        type: 'string',
        default: '7d',
    },
    keepEventLogFile: {
        description: `Maximum number of event-logs to keep. If not set, no logs will be removed. This can be a number of files or number of days. If using days, add 'd' as the suffix.`,
        type: 'string',
        default: '14d',
    },
    keepDeletionLogFile: {
        description: `Maximum number of deletion-logs to keep. If not set, no logs will be removed. This can be a number of files or number of days. If using days, add 'd' as the suffix.`,
        type: 'string',
        default: '5',
    },
    skipErrorUpload: {
        description: ``,
        type: 'boolean',
        default: false,
    },
};
