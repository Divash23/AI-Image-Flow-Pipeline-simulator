// import { Feature, Polygon, Properties } from '@turf/turf';
import { Subject } from 'rxjs';
import { Socket, socket, SocketTypes } from 'zeromq';

import { IConfiguration, mockConfiguration } from '../../configuration';
import { ImageToEngineEventDto } from '../../dto';
import { LogLevels } from '../../logger/log-levels';
import { DrainZmqService } from '../../services/drain-zmq-service';
import { EngineZmqConnectorService } from '../../services/engine-zmq-connector-service';
import { ReceivingImagesViaZmqService } from '../../services/receiving-images-via-zmq-service';

describe('Comprehensive integration test', () => {
    let receivingImagesViaZmqService: ReceivingImagesViaZmqService;
    let engineZmqConnectorService: EngineZmqConnectorService;
    let drainZmqService: DrainZmqService;

    let mockFileWatcherSocket: Socket;
    let mockEngineSocket: Socket;
    let mockDrainSocket: Socket;

    const baseTestConfig: Partial<IConfiguration> = {
        logLevel: LogLevels.Info,
        eventLogFile: 'events.log',
    };

    const mockFileWatcherAddress = 'tcp://127.0.0.1:3079';
    const mockEngineAddress = 'tcp://127.0.0.1:3077';
    const mockDrainAddress = 'tcp://127.0.0.1:3078';

    beforeAll(() => {
        mockFileWatcherSocket = socket('req').connect(mockFileWatcherAddress);
        mockEngineSocket = socket('rep').bindSync(mockEngineAddress);
        mockDrainSocket = socket('rep').bindSync(mockDrainAddress);
    });

    beforeEach(() => {
        mockConfiguration((<Partial<IConfiguration>>{
            ...baseTestConfig,
        }) as IConfiguration);
    });

    it('should throw before initialization', () => {
        expect(() => ReceivingImagesViaZmqService.getInstance()).toThrow();
        expect(() => EngineZmqConnectorService.getInstance()).toThrow();
        expect(() => DrainZmqService.getInstance()).toThrow();
    });

    it('should initialize ReceivingImagesViaZmqService', () => {
        const mockLocation = 'PLC2';
        const mockBind = true;
        const mockSocketType = 'rep';
        const mockInitParams: [string, string, boolean, keyof SocketTypes] = [
            mockFileWatcherAddress,
            mockLocation,
            mockBind,
            mockSocketType,
        ];

        receivingImagesViaZmqService = ReceivingImagesViaZmqService.init(...mockInitParams);

        expect(receivingImagesViaZmqService).toBeDefined();
        expect(ReceivingImagesViaZmqService.getInstance()).toBe(receivingImagesViaZmqService);
    });

    it('should initialize EngineZmqConnectorService', () => {
        const mockBind = false;
        const mockSocketType = 'req';
        const mockEvents = [receivingImagesViaZmqService.events$];
        const mockInitParams: [
            string,
            boolean,
            keyof SocketTypes,
            Array<Subject<ImageToEngineEventDto>>,
        ] = [mockEngineAddress, mockBind, mockSocketType, mockEvents];

        EngineZmqConnectorService.init(...mockInitParams);

        engineZmqConnectorService = EngineZmqConnectorService.getInstance();
        expect(engineZmqConnectorService).toBeDefined();
    });

    it('should initialize DrainZmqService', () => {
        const mockBind = false;
        const mockSocketType = 'req';
        const mockInitParams: [string, boolean, keyof SocketTypes] = [
            mockDrainAddress,
            mockBind,
            mockSocketType,
        ];

        DrainZmqService.init(...mockInitParams);

        drainZmqService = DrainZmqService.getInstance();
        expect(drainZmqService).toBeDefined();
    });

    // it('should send image data from mock source', async () => {
    //     const imageBuffer = fs.readFileSync('satelitte.jpg');

    //     const mockMessage: InputFileWatcherMessage = {
    //         filename: 'satelitte.jpg',
    //         rows: 200,
    //         cols: 200,
    //         channels: 1,
    //         componentId: 'component123',
    //         captureId: 'capture456',
    //         timestamp: Date.now(),
    //     };

    //     mockFileWatcherSocket.send(
    //         [imageBuffer, JSON.stringify(mockMessage)],
    //         undefined,
    //         (error?: Error) => {
    //             expect(error).toBeUndefined();
    //             if (error) Logger.getInstance().info(`Image not sent! ${error.message}`);
    //             else Logger.getInstance().info(`Image sent successfully!`);
    //         },
    //     );
    // });

    // it('should receive image data from mock source and forward it to mock engine', async () => {
    //     await Promise.all([
    //         // mock source waiting for OK response
    //         new Promise(resolve => {
    //             mockFileWatcherSocket.once('message', msg => {
    //                 const msgData = JSON.parse(msg);
    //                 expect(msgData).toEqual({ Result: 'OK' });

    //                 Logger.getInstance().info('Received OK from evc in test');

    //                 resolve(true);
    //             });
    //         }),
    //         // mock engine waiting for image data
    //         new Promise(resolve => {
    //             mockEngineSocket.once('message', () => {
    //                 Logger.getInstance().info('Received image data in mock engine from connector');
    //                 const mockLabels: LabelsInterface = {
    //                     label_1: {
    //                         vid: 'vida',
    //                         flg: 0,
    //                         z: [],
    //                         is_grid: true,
    //                         name: 'Label Name 1',
    //                         xy: [0, 0, 100, 100, 1],
    //                         av: {
    //                             '1': 'defecta',
    //                         },
    //                         confidence: 0.95,
    //                     },
    //                     label_2: {
    //                         vid: 'vidb',
    //                         flg: 1,
    //                         z: [],
    //                         is_grid: false,
    //                         name: 'Label Name 2',
    //                         xy: [50, 50, 150, 150, 2],
    //                         av: {
    //                             '1': 'defectb',
    //                         },
    //                         confidence: 0.9,
    //                     },
    //                 };

    //                 const mockDataToSend = {
    //                     version: 1,
    //                     labels: mockLabels,
    //                 };

    //                 mockEngineSocket.send([JSON.stringify(mockDataToSend)]);

    //                 resolve(true);
    //             });
    //         }),
    //     ]);
    // });

    // it('should receive label data from mock engine and forward it to mock drain', async () => {
    //     // mock drain waiting for forwarded data
    //     await new Promise(resolve => {
    //         mockDrainSocket.once('message', () => {
    //             Logger.getInstance().info('Received message from DrainService');

    //             resolve(true);
    //         });
    //     });
    // });

    afterAll(async () => {
        ReceivingImagesViaZmqService.disconnect();
        DrainZmqService.disconnect();
        EngineZmqConnectorService.disconnect();
        mockFileWatcherSocket.disconnect(mockFileWatcherAddress);
        mockEngineSocket.disconnect(mockEngineAddress);
        mockDrainSocket.disconnect(mockDrainAddress);
    });
});
