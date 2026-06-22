import type { TransformableInfo } from 'logform';
import type { TransportStreamOptions } from 'winston-transport';
import * as Transport from 'winston-transport';

export class CoreErrorLogTransport extends Transport {
    constructor(opts: TransportStreamOptions) {
        super(opts);
    }
    override log(info: unknown, next: () => void): void {
        if (!isILogInfo(info) || info.level === this.level) {
            next();
            return;
        }

        next();
    }
}

export function isILogInfo(x: unknown): x is TransformableInfo {
    return (
        typeof x === 'object' &&
        x !== null &&
        'message' in x &&
        'level' in x &&
        typeof (x as TransformableInfo).message === 'string' &&
        typeof (x as TransformableInfo).level === 'string'
    );
}
