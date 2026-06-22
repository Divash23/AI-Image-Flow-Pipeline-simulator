/* eslint-disable simple-import-sort/imports */
import * as fs from 'fs';
import { Socket, socket } from 'zeromq/v5-compat';

import { IConfiguration, mockConfiguration } from 'src/configuration';
import { Logger } from 'src/logger';
import { LogLevels } from 'src/logger/log-levels';

import { ZeroMQService } from 'src/services/zero-mq-service';
import { FileProcessor } from '../../services/file-processor';

const baseTestConfig: Partial<IConfiguration> = {
    logLevel: LogLevels.Debug,
    eventLogFile: 'events.log',
    flwFilesDeleteProcessedEnabled: false,
    flwWatchDirs: ['mock-images'],
    flwFilesNameSchemeIgnoreValues: '{}',
    flwFilesNameScheme: 'filename;counter;timestamp;captureId;componentId',
};

// type Base64Buffer = Buffer;

describe('ZeroMQService', () => {
    let sock: Socket;
    const folderPath = 'mock-images';
    const mockedZeroMqAddress = 'tcp://127.0.0.1:3066';

    beforeAll(() => {
        mockConfiguration((<Partial<IConfiguration>>{
            ...baseTestConfig,
        }) as IConfiguration);

        if (fs.existsSync(folderPath)) {
            fs.rmdirSync(folderPath, { recursive: true });
        }
        fs.mkdirSync(folderPath);

        sock = socket('rep').bind(mockedZeroMqAddress);
        FileProcessor.init('default');
        ZeroMQService.init(
            mockedZeroMqAddress,
            'IMAGE_GREY',
            baseTestConfig.flwFilesDeleteProcessedEnabled as boolean,
            true,
            'PLC2',
            true,
            'componentId',
        );
    });

    it('should return initialized instance of ZeroMQService', () => {
        Logger.getInstance().debug('Init...');
        expect(ZeroMQService.getInstance()).toBeDefined();
    });

    // it('should delete image after successfully processed', async () => {
    //     Logger.getInstance().debug('Should delete...');
    //     const imageDataMocked = fs.readFileSync('s1_1000_20230601_bc_1234567.bmp');

    //     setTimeout(() => {
    //         Logger.getInstance().debug('Writing file...');
    //         fs.writeFileSync(`${folderPath}/test.bmp`, imageDataMocked);

    //         const imagesBefore = fs.readdirSync(folderPath);

    //         // check if the file is in the folder
    //         expect(imagesBefore.indexOf('test.bmp')).toEqual(0);
    //     }, 500);

    //     await new Promise(resolve => {
    //         sock.once('message', async (image: Base64Buffer, metaJson: Buffer) => {
    //             Logger.getInstance().debug('in message callback...');
    //             const metaData = JSON.parse(metaJson.toString());

    //             // checking whether the data is sent correctly
    //             expect(metaData.filename).toEqual('test.bmp');

    //             resolve(true);
    //         });
    //     });

    //     Logger.getInstance().debug('After message received...');

    //     const imagesAfter = fs.readdirSync(folderPath);

    //     // checking whether a file has been deleted after successful processing
    //     expect(imagesAfter.indexOf('test.bmp')).toEqual(-1);
    // });

    afterAll(async () => {
        ZeroMQService.disconnect();
        sock.disconnect(mockedZeroMqAddress);
        if (!baseTestConfig.flwFilesDeleteProcessedEnabled && fs.existsSync(folderPath)) {
            Logger.getInstance().info(`Deleting mock images folder: ${folderPath}`);
            fs.rmdirSync(folderPath, { recursive: true });
        }
    });
});
