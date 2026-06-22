import { LogLevels } from 'src/logger/log-levels';

import {
    getConfiguration,
    IConfiguration,
    loadConfiguration,
    mockConfiguration,
} from '../../configuration';

describe('Configuration', () => {
    it('should throw before configuration', () => {
        expect(() => getConfiguration()).toThrow();
    });

    it('should mock configuration', () => {
        const baseTestConfig: Partial<IConfiguration> = {
            logLevel: LogLevels.Info,
            eventLogFile: 'events.log',
        };

        mockConfiguration((<Partial<IConfiguration>>{
            ...baseTestConfig,
        }) as IConfiguration);

        const config = getConfiguration();

        expect(config.eventLogFile).toEqual('events.log');
    });

    it('should load configuration', () => {
        const mockArgs = ['--logLevel', 'info', '--logFileDirectory', './.logs'];
        const config = loadConfiguration(mockArgs);

        expect(config?.logLevel).toEqual('info');
        expect(config?.logFileDirectory).toEqual('./.logs');
    });
});
