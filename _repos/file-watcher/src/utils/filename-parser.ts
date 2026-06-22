import { Logger } from '../logger';

export type VariableType = 'string' | 'number' | 'float';

export interface ParsingConfig {
    customRegex: RegExp;
    filenameSequence: string[];
    typeSequence: VariableType[];
}

export function createParsingConfig(filesNameScheme: string): ParsingConfig {
    const LETTERS_NUMBERS_HYPHEN_REGEX = '([a-zA-Z0-9-]+)';
    const NUMBERS_REGEX = '([0-9]+)';
    const FLOAT_REGEX = '([0-9]+\\.[0-9]+)';
    const EXTENSION_REGEX = '\\.(bmp|jpeg|jpg|png|tif|tiff)$';

    const filenameSequence = filesNameScheme.split(';');
    const filenameSequenceResult: string[] = [];
    const typeSequence: VariableType[] = [];

    let customRegexStr = '^';

    for (const part of filenameSequence) {
        let key = part;
        let variableType: VariableType = 'string';
        if (part.includes('=')) {
            [key, variableType] = part.split('=') as [string, VariableType];
        } else if (part === 'timestamp' || part === 'counter') {
            variableType = 'number';
        }

        switch (variableType) {
            case 'string':
                customRegexStr = customRegexStr.concat(LETTERS_NUMBERS_HYPHEN_REGEX, '_');
                typeSequence.push('string');
                break;
            case 'number':
                customRegexStr = customRegexStr.concat(NUMBERS_REGEX, '_');
                typeSequence.push('number');
                break;
            case 'float':
                customRegexStr = customRegexStr.concat(FLOAT_REGEX, '_');
                typeSequence.push('float');
                break;
            default:
                Logger.getInstance().error(`Invalid variable type: ${variableType}`);
                continue;
        }
        filenameSequenceResult.push(key);
    }

    customRegexStr = customRegexStr.slice(0, -1); // remove last '_'
    customRegexStr = customRegexStr.concat(EXTENSION_REGEX);

    Logger.getInstance().info(`Custom regex for filename parsing: ${customRegexStr}`);

    return {
        customRegex: new RegExp(customRegexStr, 'i'),
        filenameSequence: filenameSequenceResult,
        typeSequence,
    };
}

export function castVariableType(value: string, type: VariableType): string | number {
    switch (type) {
        case 'string':
            return value;
        case 'number':
        case 'float':
            return Number(value);
        default:
            return value;
    }
}
