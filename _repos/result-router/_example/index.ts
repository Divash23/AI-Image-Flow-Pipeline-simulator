// run with `npm run example`
import * as fs from 'fs';
import * as path from 'path';
import * as sharp from 'sharp';
import { Socket, socket } from 'zeromq';

const createSocket = (address: string): Socket => {
    const sock = socket('req');
    sock.connect(address);
    console.log(`connected to socket on ${address}`);
    return sock;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sendMessage = (sock: Socket, message: any[]): void => {
    sock.send(message, undefined, (err: unknown) => {
        if (err) {
            console.error(err);
            return;
        }
        console.log('message sent successfully');
    });

    sock.on('message', (msg: string) => {
        return msg;
        // sock.close();
        // process.exit(0);
    });
};

let counter = 0;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const runExample = async (sock: Socket, data: any, info: any, timestamp: number) => {
    counter++;
    console.log(data ? counter : 'no data');
    const metaData = {
        filename: `abc_1_20230830094150_capture123_${counter}.png`,
        storageFilename: `123_someCapture_${timestamp}_NOK.png`,
        componentId: counter,
        captureId: 'someCapture',
        componentType: 30101,
        inspection_result: 'NOK',
        confidence: 0.8,
        inspectionJson: {
            labels: {
                '123456': {
                    vid: '1',
                    confidence: 0.2,
                    flg: 1,
                    is_grid: true,
                    name: 'name',
                    z: [],
                    xy: [2, 200, 300, 500, 1000],
                    av: { '1': '2' },
                },
                '123234456': {
                    vid: '1',
                    confidence: 1,
                    flg: 1,
                    is_grid: true,
                    name: 'name',
                    z: [],
                    xy: [2, 3000, 1000, 3300, 1100],
                    av: { '1': '2' },
                },
            },
            version: 2,
        },
        timestamp,
        confidenceThreshold: 0.7,
        height: info.height,
        width: info.width,
        channels: info.channels,
    };

    const message = ['message', data, JSON.stringify(metaData)];
    sendMessage(sock, message);
};

const main = async () => {
    const thisSock = createSocket('tcp://localhost:5644');
    const imagePath = 'image_20231219094828525.png';
    const src = path.join(__dirname, imagePath);
    const imageBuffer = fs.readFileSync(src);
    const image = sharp(imageBuffer, { limitInputPixels: 0, unlimited: true });
    const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
    // const buff = Buffer.from(imageBuffer).toString('base64');
    const timestamp = Date.now();

    setInterval(() => {
        runExample(thisSock, data, info, timestamp);
    }, 1000 / 10); // ~24 Hz
};

main().catch(err => {
    console.error(err);
    process.exit(1);
});
