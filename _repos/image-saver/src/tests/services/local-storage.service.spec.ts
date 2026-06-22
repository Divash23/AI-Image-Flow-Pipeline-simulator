import * as fs from 'fs';

import { MetaDataDto } from '../../dto';
import { LocalStorageService } from '../../services/local-storage.service';

jest.mock('fs');
jest.mock('../../logger', () => ({
    Logger: {
        getInstance: jest.fn().mockReturnValue({
            info: jest.fn(),
            error: jest.fn(),
            debug: jest.fn(),
            warn: jest.fn(),
        }),
    },
}));

const makeMetadata = (overrides: Partial<MetaDataDto> = {}): MetaDataDto => ({
    filename: 'capture_step1',
    componentId: 'comp1',
    captureId: 'cap1',
    detectedDefectClasses: [],
    inspection_result: 'OK',
    inspectionJson: {},
    timestamp: 1712345678000,
    confidence: 0.95,
    confidenceThreshold: 0.5,
    storageFilename: '',
    height: 100,
    width: 100,
    channels: 1,
    image_type: 'png',
    ...overrides,
});

describe('LocalStorageService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        (fs.mkdirSync as jest.Mock).mockReturnValue(undefined);
        (fs.chmodSync as jest.Mock).mockReturnValue(undefined);
        (fs.writeFile as unknown as jest.Mock).mockImplementation(
            (_path: unknown, _data: unknown, cb: (err: NodeJS.ErrnoException | null) => void) => {
                cb(null);
            },
        );
    });

    describe('store() — imsStoreOriginalFilename = true', () => {
        let service: LocalStorageService;

        beforeEach(() => {
            service = new LocalStorageService('/store', true);
        });

        it('inserts OK before extension', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({ filename: 'step1.png', inspection_result: 'OK' }),
            );
            expect(filename).toBe('step1_OK.png');
        });

        it('inserts NOK before extension', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({ filename: 'step1.png', inspection_result: 'NOK' }),
            );
            expect(filename).toBe('step1_NOK.png');
        });

        it('uses lastIndexOf so only the final dot is treated as extension separator', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({ filename: 'capture.step.1.png', inspection_result: 'OK' }),
            );
            expect(filename).toBe('capture.step.1_OK.png');
        });

        it('appends _OK.png when filename has no extension', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({ filename: 'capture_step1', inspection_result: 'OK' }),
            );
            expect(filename).toBe('capture_step1_OK.png');
        });

        it('appends _NOK.png when filename has no extension', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({ filename: 'capture_step1', inspection_result: 'NOK' }),
            );
            expect(filename).toBe('capture_step1_NOK.png');
        });

        it('uses UNKNOWN when inspection_result is absent at runtime (no extension)', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({
                    filename: 'capture_step1',
                    inspection_result: undefined as unknown as 'OK',
                }),
            );
            expect(filename).toBe('capture_step1_UNKNOWN.png');
            expect(filename).not.toContain('undefined');
        });

        it('uses UNKNOWN when inspection_result is absent at runtime (with extension)', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({
                    filename: 'step1.png',
                    inspection_result: undefined as unknown as 'OK',
                }),
            );
            expect(filename).toBe('step1_UNKNOWN.png');
            expect(filename).not.toContain('undefined');
        });

        it('regression: never produces _undefinedN pattern from Lumina template filename', async () => {
            // Old bug: indexOf('.') = -1 → slice(0,-1) drops last digit, undefined stringifies
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({
                    filename: '1712345678000_capture_step1',
                    inspection_result: undefined as unknown as 'OK',
                }),
            );
            expect(filename).not.toMatch(/_undefined/);
            expect(filename).toBe('1712345678000_capture_step1_UNKNOWN.png');
        });

        it('writes image to the correct path', async () => {
            await service.store(
                Buffer.from('data'),
                makeMetadata({ filename: 'step1.png', inspection_result: 'OK' }),
            );
            expect(fs.writeFile).toHaveBeenCalledWith(
                '/store/images/step1_OK.png',
                expect.any(Buffer),
                expect.any(Function),
            );
        });

        it('rejects when writeFile fails', async () => {
            const err = new Error('disk full') as NodeJS.ErrnoException;
            (fs.writeFile as unknown as jest.Mock).mockImplementation(
                (_p: unknown, _d: unknown, cb: (e: NodeJS.ErrnoException | null) => void) =>
                    cb(err),
            );
            await expect(
                service.store(Buffer.from(''), makeMetadata({ filename: 'step1.png' })),
            ).rejects.toThrow('disk full');
        });
    });

    describe('store() — imsStoreOriginalFilename = false', () => {
        let service: LocalStorageService;

        beforeEach(() => {
            service = new LocalStorageService('/store', false);
        });

        it('uses storageFilename when provided', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({ storageFilename: 'custom_name.png' }),
            );
            expect(filename).toBe('custom_name.png');
        });

        it('builds filename from metadata when storageFilename is empty', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({
                    storageFilename: '',
                    componentId: 'comp1',
                    captureId: 'cap1',
                    timestamp: 1712345678000,
                    inspection_result: 'OK',
                    image_type: 'png',
                }),
            );
            expect(filename).toBe('comp1_cap1_1712345678000_OK.png');
        });

        it('uses UNKNOWN when storageFilename is empty and inspection_result is absent', async () => {
            const { filename } = await service.store(
                Buffer.from(''),
                makeMetadata({
                    storageFilename: '',
                    inspection_result: undefined as unknown as 'OK',
                    image_type: 'png',
                }),
            );
            expect(filename).not.toContain('undefined');
            expect(filename).toContain('UNKNOWN');
        });
    });

    describe('getFilePath', () => {
        it('returns absolute path inside images subdir', () => {
            const service = new LocalStorageService('/store', false);
            expect(service.getFilePath('image.png')).toBe('/store/images/image.png');
        });
    });

    describe('initialize', () => {
        it('creates the images subdirectory with recursive flag', () => {
            const service = new LocalStorageService('/store', false);
            service.initialize();
            expect(fs.mkdirSync).toHaveBeenCalledWith('/store/images', { recursive: true });
        });

        it('sets directory permissions to 0777', () => {
            const service = new LocalStorageService('/store', false);
            service.initialize();
            expect(fs.chmodSync).toHaveBeenCalledWith('/store/images', '0777');
        });
    });
});
