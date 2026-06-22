export type UserRole = 'user' | 'admin';

export interface User {
  id: number;
  username: string;
  role: UserRole;
}

export interface AuthUser extends User {
  isSystemUser: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LoginResponse {
  accessToken: string;
  user: User;
}

export interface CreateUserRequest {
  username: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserRequest {
  username?: string;
  password?: string;
  role?: UserRole;
}
