import { OptionsOf } from './options-of';

export interface IInspectionOptions {
    evcZmqInput: string;
    evcZmqInput2: string;
    evcZmqEngine: string;
    evcZmqOutput: string;
    evcNetEngineUrl: string;
    evcNetEnginePort: number;
    evcRedisHost: string;
    evcRedisPort: number;
    evcEnableMockEngineJson: boolean;
    evcRecordEngineResults: boolean;
    evcZmqEngineConnectionType: string;
}

export const inspectionOptions: OptionsOf<IInspectionOptions> = {
    evcZmqInput: {
        description: 'File Watcher ZMQ address',
        type: 'string',
        default: '',
    },
    evcZmqInput2: {
        description: 'Optional second File Watcher ZMQ address',
        type: 'string',
        default: '',
    },
    evcZmqEngine: {
        description: 'Engine ZMQ address',
        type: 'string',
        default: '',
    },
    evcZmqEngineConnectionType: {
        description:
            'Engine ZMQ connection type (req for request/reply blocking mode, dealer for non-blocking batch mode)',
        type: 'string',
        default: 'req',
        enum: ['req', 'dealer'],
    },
    evcZmqOutput: {
        description: 'Backend ZMQ address',
        type: 'string',
        default: '',
    },
    evcNetEngineUrl: {
        description: 'Engine base URL',
        type: 'string',
        default: '',
    },
    evcNetEnginePort: {
        description: 'Engine Port',
        type: 'number',
        default: 0,
    },
    evcRedisHost: {
        description: 'Redis host',
        type: 'string',
        default: '',
    },
    evcRedisPort: {
        description: 'Redis Port',
        type: 'number',
        default: 0,
    },
    evcEnableMockEngineJson: {
        description:
            'Whether to append mock predicted polygons (separete from evcStubPolygonsPath)',
        type: 'boolean',
        default: false,
    },
    evcRecordEngineResults: {
        description: 'Whether to record engine results to JSON files',
        type: 'boolean',
        default: false,
    },
};
