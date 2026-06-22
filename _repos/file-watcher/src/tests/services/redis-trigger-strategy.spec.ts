import * as ioredis from 'ioredis';
import Redis from 'ioredis-mock';
import { first, Subject } from 'rxjs';

import { IConfiguration, mockConfiguration } from '../../configuration';
import { ComponentDataDto } from '../../dto';
import { LogLevels } from '../../logger/log-levels';
import { RedisTriggerStrategy } from '../../trigger-strategies/redis-trigger-strategy';

const baseTestConfig: Partial<IConfiguration> = {
    logLevel: LogLevels.Debug,
    eventLogFile: 'events.log',
};

jest.mock('fs', () => ({
    mkdirSync: jest.fn().mockImplementation(path => {
        console.log(`Mocked mkdirSync called for path: ${path}`);
    }),
    existsSync: jest.fn().mockReturnValue(true),
    createWriteStream: jest.fn().mockReturnValue({
        on: jest.fn().mockImplementation((event, callback) => {
            if (event === 'finish') {
                callback();
            }
        }),
        end: jest.fn(),
    }),
    readdirSync: jest.fn().mockImplementation(() => {
        return ['product_12345.jpg'];
    }),
    lstatSync: jest.fn().mockReturnValue({
        isDirectory: jest.fn().mockReturnValue(false),
    }),
}));

jest.mock('ioredis', () => {
    const RedisMock = jest.requireActual('ioredis-mock');
    RedisMock.prototype.subscribe = jest
        .fn()
        .mockImplementation(function (this: typeof RedisMock, channel) {
            this.emit(
                'message',
                channel,
                JSON.stringify({ barcode: '12345', imagePath: '/test-images/to/image' }),
            );
        });
    return RedisMock;
});

describe('RedisTrigger', () => {
    let service: RedisTriggerStrategy;
    let redis: ioredis.Redis;
    const mockEvents = new Subject<ComponentDataDto>();
    const mockRedisHost = 'mocked-host';
    const mockRedisPort = 123;
    const folderPath = ['/test-images'];

    const config = {
        ...baseTestConfig,
        flwRedisHost: mockRedisHost,
        flwRedisPort: mockRedisPort,
        flwWatchDirs: folderPath,
    } as IConfiguration;

    beforeAll(() => {
        mockConfiguration(config);

        redis = new Redis({
            host: mockRedisHost,
            port: mockRedisPort,
        });

        service = RedisTriggerStrategy.init(
            mockRedisHost,
            mockRedisPort,
            folderPath,
            mockEvents,
            'barcode',
            'newComponent',
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
        redis.disconnect();
    });

    it('should initialize RedisTriggerStrategy correctly', () => {
        expect(service).toBeInstanceOf(RedisTriggerStrategy);
    });

    it('should connect to Redis with provided configuration', () => {
        expect(redis.options.host).toBe(mockRedisHost);
        expect(redis.options.port).toBe(mockRedisPort);
    });

    it('should subscribe to "newComponent" channel on Redis', async () => {
        const testData: ComponentDataDto = {
            barcode: '12345',
            imagePath: '/test-images/to/image',
        };

        redis.emit('message', 'newComponent', JSON.stringify(testData));
    });

    it('should handle incoming Redis messages correctly', async () => {
        const testData: ComponentDataDto = {
            barcode: '12345',
            imagePath: '/test-images/product_12345.jpg',
        };

        setTimeout(() => {
            service.redisClient?.emit('message', 'newComponent', JSON.stringify(testData));
        }, 1000);

        const componentData = await service.events$.pipe(first()).toPromise();
        const receivedData = componentData?.imagePath || undefined;

        expect(receivedData).toMatch(testData.imagePath ?? '');
    });

    it('should search for file path in given folder', () => {
        const barcode = '12345';
        const expectedPath = '/test-images/product_12345.jpg';

        const result = service.searchFilePathInFolder(folderPath[0], barcode);
        expect(result).toBe(expectedPath);
    });
});
