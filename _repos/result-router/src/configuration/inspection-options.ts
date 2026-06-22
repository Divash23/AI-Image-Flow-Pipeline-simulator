import { OptionsOf } from './options-of';

export interface IInspectionOptions {
    rrZmqInput: string;
    rrZmqIms: string;
    rrZmqBck: string;
    rrZmqTrp: string;
    rrZmqHub: string;
    rrSharpThreads: number;
    rrRescaleFactor: number;
    rrPngQuality: number;
    rrPngPalette: boolean;
    rrImageType: string;
    rrCaptureIdsMapping: string; // JSON string that will be parsed into Record<string, string>
    // rrRedisHost: string;
    // rrRedisPort: number;
}

export const inspectionOptions: OptionsOf<IInspectionOptions> = {
    rrZmqInput: {
        description: 'ZMQ input address',
        type: 'string',
        default: '',
    },
    rrZmqIms: {
        description: 'ZMQ address of the Image Saver (IMS)',
        type: 'string',
        default: '',
    },
    rrZmqBck: {
        description: 'ZMQ address of the Backend (BCK)',
        type: 'string',
        default: '',
    },
    rrZmqTrp: {
        description: 'ZMQ address of the TCP Result Pusher (TRP) – optional!',
        type: 'string',
        default: '',
    },
    rrZmqHub: {
        description: 'ZMQ address of the PLC Hub (HUB) – optional! Uses PUSH socket.',
        type: 'string',
        default: '',
    },
    rrSharpThreads: {
        description: 'The number of sharp concurrency',
        type: 'number',
        default: 0,
    },
    rrRescaleFactor: {
        description: 'Rescale factor',
        type: 'number',
        default: 1,
    },
    rrPngQuality: {
        description: 'PNG quality in percentage between 0 and 100',
        type: 'number',
        default: 100,
    },
    rrPngPalette: {
        description: 'Enable indexed PNG palette quantization (true/false)',
        type: 'boolean',
        default: false,
    },
    rrImageType: {
        description: 'Format of the image [png,jpeg]',
        type: 'string',
        default: 'png',
    },
    rrCaptureIdsMapping: {
        description:
            'JSON mapping between original captureIds and mapped values (format: {"originalId1":"mappedId1","originalId2":"mappedId2"})',
        type: 'string',
        default: '{}',
    },

    // rrRedisHost: {
    //     description: 'Redis host',
    //     type: 'string',
    //     default: '',
    // },
    // rrRedisPort: {
    //     description: 'Redis Port',
    //     type: 'number',
    //     default: 0,
    // },
};
