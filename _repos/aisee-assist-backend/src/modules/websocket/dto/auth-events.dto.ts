export interface AuthSettingsChangedEventDto {
    sessionTimeoutMinutes: number;
}

export interface AuthForceLogoutEventDto {
    reason:
        | 'user-deleted'
        | 'password-changed'
        | 'session-expired'
        | 'role-changed';
}

export interface AuthRoleChangedEventDto {
    newRole: 'user' | 'admin';
}
