import * as yargs from 'yargs';

import { IInspectionOptions, inspectionOptions } from './inspection-options';
import { ILoggingOptions, loggingYargsOptions } from './logging-options';
import { IServiceOptions, serviceYargsOptions } from './service-options';

export interface IConfiguration extends ILoggingOptions, IServiceOptions, IInspectionOptions {}

let _configuration: IConfiguration | undefined;

export function getConfiguration(): IConfiguration {
    if (!_configuration) {
        throw new Error(`Configuration not loaded! Please call loadConfiguration first!`);
    }
    return _configuration;
}

export function loadConfiguration(argv: string[]): IConfiguration | undefined {
    _configuration = yargs
        .env(true)
        .wrap(process.stdout.columns)
        .usage(
            [
                'You can set every option also with an environment variable.',
                'Just use UPPER_SNAKE_CASE for the name instead of camelCase.',
                'For example you can set the --aiSeeCoreHost option',
                'with the env var AI_SEE_CORE_HOST=https://aisee.elunic.com',
            ].join(' '),
        )
        .options(loggingYargsOptions)
        .options(serviceYargsOptions)
        .options(inspectionOptions)
        .parse(argv);
    // Logger.getInstance().debug('loaded config:\n' + JSON.stringify(_configuration, undefined, 4));
    return _configuration;
}

export function mockConfiguration(configuration: IConfiguration | undefined): void {
    _configuration = configuration;
}
