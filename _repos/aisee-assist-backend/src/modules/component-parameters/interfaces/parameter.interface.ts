export interface ParameterSchema {
    enabled: boolean;
    parameters: ParameterDefinition[];
}

export interface ParameterDefinition {
    id: string;
    label: string;
    type: 'text' | 'number' | 'dropdown' | 'checkbox';
    required: boolean;
    options?: string[];
    defaultValue?: any;
}

export type ParameterJsonValue =
    | string
    | number
    | boolean
    | null
    | ParameterJsonValue[]
    | { [key: string]: ParameterJsonValue };

export interface ParameterValues {
    [key: string]: ParameterJsonValue;
}
