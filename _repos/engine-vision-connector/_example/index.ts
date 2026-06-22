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
        console.log(`Received message: ${msg}`);
        sock.close();
        process.exit(0);
    });
};

const main = async () => {
    const sock = createSocket('tcp://localhost:5641');
    const src = path.join(__dirname, 'abc_1_20230830094150_capture123_component345.jpg');
    const imageBuffer = fs.readFileSync(src);
    const image = sharp(imageBuffer, { limitInputPixels: 0, unlimited: true });
    const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });

    const metaData = {
        filename: 'abc_1_20230830094150_capture123_123.jpg',
        componentId: 'component345',
        captureId: 'capture123',
        timestamp: Date.now(),
        rows: info.height,
        cols: info.width,
        channels: info.channels,
    };

    console.log('Sending message to EVC', metaData);

    const message = [data, JSON.stringify(metaData)];

    sendMessage(sock, message);
};

main();
