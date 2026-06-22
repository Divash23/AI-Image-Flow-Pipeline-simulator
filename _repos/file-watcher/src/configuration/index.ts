import * as yargs from 'yargs';

import { IInspectionOptions, inspectionOptions } from './inspection-options';
import { ILoggingOptions, loggingYargsOptions } from './logging-options';

export interface IConfiguration extends ILoggingOptions, IInspectionOptions {}

let _configuration: IConfiguration | undefined;

export function getConfiguration(): IConfiguration {
    if (!_configuration) {
        throw new Error(`Configuration not loaded! Please call loadConfiguration first!`);
    }
    return _configuration;
}

export function loadConfiguration(argv: string[]): IConfiguration {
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
        .options(inspectionOptions)
        .parse(argv);

    return _configuration;
}

export function mockConfiguration(configuration: IConfiguration | undefined): void {
    _configuration = configuration;
}
