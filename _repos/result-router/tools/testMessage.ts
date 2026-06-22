import * as sharp from 'sharp';
import * as zmq from 'zeromq';

export interface LabelInterface {
    vid: string;
    flg: number;
    z: [];
    is_grid: boolean;
    name?: string;
    xy: number[];
    av: {
        '1': string; // defect label id
    };
    confidence?: number;
}

export interface LabelsInterface {
    [key: string]: LabelInterface;
}

export interface MetaDataDto {
    filename: string;
    componentId: string;
    captureId: string;
    inspection_result: 'OK' | 'NOK';
    inspectionJson: {
        version?: number;
        labels?: LabelsInterface;
    };
    timestamp: number;
    confidence: number;
    confidenceThreshold: number;
    height: number;
    width: number;
    channels: 1 | 2 | 3 | 4;
}

// Create a new zeromq push socket
let sock = zmq.socket('req');

// Connect to the socket
sock.connect('tcp://127.0.0.1:5644');

const width = 4000;
const height = 3000;
const channels = 3;
const rgbaPixel = 0xffffff;

const canvas = Buffer.alloc(width * height * channels, rgbaPixel);

for (let i = 0; i < width * height * channels; i++) {
    canvas[i] = Math.floor(Math.random() * 256); // Random value between 0 and 255
}
const capture: MetaDataDto = {
    filename: 'test.png',
    componentId: 'test',
    captureId: 'test',
    inspection_result: 'OK',
    inspectionJson: {
        version: 1,
        labels: {
        '1': {
            vid: 'test',
            flg: 1,
            z: [],
            is_grid: false,
            name: 'test',
            xy: [0, 0],
            av: {
            '1': 'test',
            },
            confidence: 1,
        },
        },
    },
    timestamp: Date.now(),
    confidence: 1,
    confidenceThreshold: 1,
    height,
    width,
    channels,
    };
console.log(capture);
sharp(canvas, { raw : { width, height, channels } })
// Create a new sharp image
  .toBuffer()
  .then(async (data) => {
    // Send the image data over zeromq
    sock.send(["message",data, JSON.stringify(capture)]);
    console.log('Sent image');


    sock.close();
  })
  .catch(err => {
    console.error('An error occurred:', err);
  });