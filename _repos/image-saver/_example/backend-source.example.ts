import * as fs from 'fs';
import * as path from 'path';
import * as sharp from 'sharp';
import { Socket, socket } from 'zeromq';

import { ManualAnnotationsDto } from '../src/dto';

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
    });
};

const main = async () => {
    const sock = createSocket('tcp://localhost:5648');
    const src = path.join(__dirname, 'abc_1_20230830094150_capture123_component345.jpg');
    const imageBuffer = fs.readFileSync(src);
    const image = sharp(imageBuffer, { limitInputPixels: 0, unlimited: true });
    const { data } = await image.raw().png().toBuffer({ resolveWithObject: true });

    const componentId = '345';
    const captureId = 'capture123';

    const metaData: ManualAnnotationsDto = {
        filename: `abc_1_20230830094150_${captureId}_${componentId}.png`,
        storageFilename: `${componentId}_${captureId}_1727789414725_OK.png`,
        componentId,
        captureId,
        manualInspectionResult: ['Ok'],
        inspection_result: 'OK',
    };

    const message = [data, Buffer.from(JSON.stringify(metaData), 'utf8')];
    sendMessage(sock, message);
};

main();
