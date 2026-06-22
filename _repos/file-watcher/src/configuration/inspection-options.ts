import { OptionsOf } from './options-of';

export interface IInspectionOptions {
    flwZmqOutput: string;
    flwWatchStrategy: string;
    flwWatchDirs: string[];
    flwFilesNameSchemeEnabled: boolean;
    flwFilesNameScheme: string;
    flwFilesStaticCaptureIdEnabled: boolean;
    flwFilesStaticCaptureId?: string;
    flwFilesColorMode: string;
    flwFilesDeleteProcessedEnabled: boolean;
    flwRedisHost: string;
    flwRedisPort: number;
    flwSearchVariable: string;
    flwRedisSubscribeChannel: string;
    flwScaleFactor: number;
    flwDateFormat: string;
    flwFilesNameSchemeIgnoreValues: string;
    flwFilesNameSchemeIgnoreDelete: boolean;
}

export const inspectionOptions: OptionsOf<IInspectionOptions> = {
    flwZmqOutput: {
        description: 'ZMQ address',
        type: 'string',
        default: 'tcp://0.0.0.0:4444',
    },
    flwWatchStrategy: {
        description: 'Trigger strategy',
        type: 'string',
        default: '',
    },
    flwWatchDirs: {
        description: 'File Watchers folders',
        type: 'array',
        default: ['./images'],
        coerce: (arg: string[]): string[] => {
            if (arg.length === 1 && arg[0].includes(';')) {
                return arg[0].split(';');
            }
            return arg;
        },
    },
    flwFilesNameSchemeEnabled: {
        description: 'Enables parsing meta information from filename as defined in filenameScheme',
        type: 'boolean',
        default: false,
    },
    flwFilesNameScheme: {
        description: 'Filename scheme for proper parsing',
        type: 'string',
        default: 'filename;counter;timestamp;captureId;componentId',
    },
    flwFilesStaticCaptureIdEnabled: {
        description: 'Using static capture id',
        type: 'boolean',
        default: true,
    },
    flwFilesStaticCaptureId: {
        description: 'Static capture id',
        type: 'string',
        default: '',
    },
    flwFilesColorMode: {
        description: 'Input image type',
        type: 'string',
        default: 'IMAGE_GREY',
    },
    flwFilesDeleteProcessedEnabled: {
        description: 'Whether to delete successfully processed images',
        type: 'boolean',
        default: false,
    },
    flwRedisHost: {
        description: 'The Redis host',
        type: 'string',
        default: '127.0.0.1',
    },
    flwRedisPort: {
        description: 'The Redis port',
        type: 'number',
        default: 6379,
    },
    flwSearchVariable: {
        description: 'The variable that the RedisTriggerStrategy will look for on message',
        type: 'string',
        default: 'barcode',
    },
    flwRedisSubscribeChannel: {
        description: 'The channel that the RedisTriggerStrategy subscribes to',
        type: 'string',
        default: 'newComponent',
    },
    flwScaleFactor: {
        description: 'Factor to resize images before sending them further',
        type: 'number',
        default: 1.0,
    },
    flwDateFormat: {
        description: 'The date format that is parsed from new files',
        type: 'string',
        default: 'yyyymmdd',
    },
    flwFilesNameSchemeIgnoreValues: {
        description: 'JSON string containing values to ignore for each filename scheme variable',
        type: 'string',
        default: '{}',
    },
    flwFilesNameSchemeIgnoreDelete: {
        description: 'If true, files matching ignore patterns will be deleted',
        type: 'boolean',
        default: false,
    },
};
