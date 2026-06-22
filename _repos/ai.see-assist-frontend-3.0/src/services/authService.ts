import { getApiClient } from '../api/apiClient';
import {
  LoginResponse,
  AuthUser,
  CreateUserRequest,
  UpdateUserRequest,
} from '../types/auth';

export const authService = {
  async login(username: string, password: string): Promise<LoginResponse> {
    const api = await getApiClient();
    const response = await api.post<LoginResponse>('/auth/login', {
      username,
      password,
    });
    return response.data;
  },

  async getCurrentUser(): Promise<{
    id: number;
    username: string;
    role: string;
  }> {
    const api = await getApiClient();
    const response = await api.get('/auth/me');
    return response.data;
  },

  async getUsers(): Promise<AuthUser[]> {
    const api = await getApiClient();
    const response = await api.get<AuthUser[]>('/auth/users');
    return response.data;
  },

  async createUser(data: CreateUserRequest): Promise<AuthUser> {
    const api = await getApiClient();
    const response = await api.post<AuthUser>('/auth/users', data);
    return response.data;
  },

  async updateUser(id: number, data: UpdateUserRequest): Promise<AuthUser> {
    const api = await getApiClient();
    const response = await api.put<AuthUser>(`/auth/users/${id}`, data);
    return response.data;
  },

  async deleteUser(id: number): Promise<void> {
    const api = await getApiClient();
    await api.delete(`/auth/users/${id}`);
  },

  async logout(): Promise<void> {
    const api = await getApiClient();
    await api.post('/auth/logout');
  },
};
