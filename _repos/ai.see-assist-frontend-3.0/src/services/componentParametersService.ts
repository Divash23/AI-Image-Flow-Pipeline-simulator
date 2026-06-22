import axios from 'axios';
import { useConfigStore } from '../store/configStore';
import {
  ParameterSchema,
  ActiveParametersResponse,
  SubmitParametersResponse,
  ParameterValues,
} from '../types/componentParameters.interface';

export class ComponentParametersService {
  static async getSchema(): Promise<ParameterSchema> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.get<ParameterSchema>(
        `${backendUrl}/component-parameters/schema`
      );
      return response.data;
    } catch (error) {
      console.error('Failed to fetch parameter schema:', error);
      throw error;
    }
  }

  static async getActiveParameters(): Promise<ActiveParametersResponse> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.get<ActiveParametersResponse>(
        `${backendUrl}/component-parameters/active`
      );
      return response.data;
    } catch (error) {
      console.error('Failed to fetch active parameters:', error);
      throw error;
    }
  }

  static async saveSchema(
    schema: ParameterSchema
  ): Promise<{ success: boolean; message: string }> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.put<{ success: boolean; message: string }>(
        `${backendUrl}/component-parameters/schema`,
        schema
      );
      return response.data;
    } catch (error) {
      console.error('Failed to save parameter schema:', error);
      throw error;
    }
  }

  static async submitParameters(
    parameters: ParameterValues
  ): Promise<SubmitParametersResponse> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.post<SubmitParametersResponse>(
        `${backendUrl}/component-parameters/submit-active`,
        { parameters }
      );
      return response.data;
    } catch (error) {
      console.error('Failed to submit parameters:', error);
      throw error;
    }
  }
}
