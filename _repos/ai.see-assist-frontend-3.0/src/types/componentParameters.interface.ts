export interface ParameterDefinition {
  id: string;
  label: string;
  type: 'text' | 'number' | 'dropdown' | 'checkbox';
  required: boolean;
  options?: string[];
  defaultValue?: string | number | boolean;
}

export interface ParameterSchema {
  enabled: boolean;
  parameters: ParameterDefinition[];
}

export type ParameterValues = Record<string, string | number | boolean>;

export interface ActiveParametersResponse {
  parameters: ParameterValues | null;
  schema: ParameterSchema;
}

export interface SubmitParametersResponse {
  success: boolean;
  message: string;
  parameters: ParameterValues;
}
