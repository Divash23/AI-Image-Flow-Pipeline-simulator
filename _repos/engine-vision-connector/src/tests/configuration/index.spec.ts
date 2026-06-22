import { getConfiguration, loadConfiguration } from '../../configuration';

describe('Configuration module', () => {
    it('should throw an error before initialization', () => {
        expect(() => getConfiguration()).toThrow();
    });

    describe('loadConfiguration', () => {
        // Constants for shared config values
        const EVENT_LOG_FILE = 'events.log';
        const testConfigVars = {
            eventLogFile: EVENT_LOG_FILE, // explicitly set
        };

        it('should load configuration with args', () => {
            const args = ['--eventLogFile', EVENT_LOG_FILE];

            const configFromArgs = loadConfiguration(args);
            const sameConfig = getConfiguration();

            expect(configFromArgs).toBe(sameConfig);
            expect(configFromArgs).toEqual(expect.objectContaining(testConfigVars));
        });
    });
});
