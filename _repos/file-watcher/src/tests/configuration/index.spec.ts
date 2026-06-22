import { getConfiguration, loadConfiguration } from 'src/configuration';

describe('Configuration module', () => {
    it('should throw an error before initialization', () => {
        expect(() => getConfiguration()).toThrow();
    });

    describe('loadConfiguration', () => {
        let EVENT_LOG_FILE: string;
        let IMAGE_FOLDER: string;
        let TEST_FOLDER: string;
        let testConfigVars: Record<string, unknown>;

        beforeEach(() => {
            EVENT_LOG_FILE = 'events.log';
            IMAGE_FOLDER = '/images';
            TEST_FOLDER = '/test-coerce';
            testConfigVars = {
                eventLogFile: EVENT_LOG_FILE, // explicitly set
                flwWatchDirs: [IMAGE_FOLDER, TEST_FOLDER], // for testing coerce
                flwFilesDeleteProcessedEnabled: false, // example default
            };
        });

        it('should handle watchfolders given as a semicolon-separated string', () => {
            const coercedArgs = [
                '--eventLogFile',
                EVENT_LOG_FILE,
                '--flwWatchDirs',
                `${IMAGE_FOLDER};${TEST_FOLDER}`,
            ];

            const configFromCoercedArgs = loadConfiguration(coercedArgs);
            const sameConfig = getConfiguration();

            expect(configFromCoercedArgs).toBe(sameConfig);
            expect(configFromCoercedArgs).toEqual(expect.objectContaining(testConfigVars));
        });

        it('should handle watchfolders given as separate strings', () => {
            const separateArgs = [
                '--eventLogFile',
                EVENT_LOG_FILE,
                '--flwWatchDirs',
                IMAGE_FOLDER,
                TEST_FOLDER,
            ];

            const configFromSeparateArgs = loadConfiguration(separateArgs);

            expect(configFromSeparateArgs).toEqual(expect.objectContaining(testConfigVars));
        });
    });
});
