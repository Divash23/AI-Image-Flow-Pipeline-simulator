import { OptionsOf } from './options-of';

export interface IInspectionOptions {
    imsZmqRr: string;
    imsZmqBck: string;
    imsZmqUpl: string;
    imsPathStoreUpl: string;
    imsPathStoreLocal: string;
    imsStoreOriginalFilename: boolean;
    imsRedisHost: string;
    imsRedisPort: number;
    imsLabelsMapping: string;
}

export const inspectionOptions: OptionsOf<IInspectionOptions> = {
    imsZmqRr: {
        description: 'Input ZMQ address for receiving from Result Router (RR)',
        type: 'string',
        default: '',
    },
    imsZmqBck: {
        description: 'Input ZMQ address for receiving from Backend (BCK)',
        type: 'string',
        default: '',
    },
    imsZmqUpl: {
        description: 'Output ZMQ address for sending to Uploader (UPL)',
        type: 'string',
        default: '',
    },
    imsRedisHost: {
        description: 'Redis server host',
        type: 'string',
        default: 'redis',
    },
    imsRedisPort: {
        description: 'Redis server port',
        type: 'number',
        default: 6379,
    },
    imsPathStoreUpl: {
        description: 'Path where images will be stored for Uploader (UPL)',
        type: 'string',
        default: '',
    },
    imsPathStoreLocal: {
        description: 'Path where images will alternatively be stored locally',
        type: 'string',
        default: '',
    },
    imsStoreOriginalFilename: {
        description:
            'Whether to retain the original file name when saving image – only relevant if UPL is not active',
        type: 'boolean',
        default: false,
    },
    imsLabelsMapping: {
        description:
            'Mapping of numeric keys to defect class names (e.g., {"1":"Kratzer","2":"Kleber","3":"Kerbe"})',
        type: 'string',
        default: '{}',
    },
};
