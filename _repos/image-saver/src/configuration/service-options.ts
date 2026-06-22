import { OptionsOf } from './options-of';

const seconds = 1000;

export interface IServiceOptions {
    watcherTasksInterval: number;
}

export const serviceYargsOptions: OptionsOf<IServiceOptions> = {
    watcherTasksInterval: {
        description: 'The interval of tasks execution.',
        type: 'number',
        default: 60 * seconds,
        defaultDescription: '60 seconds',
    },
};
