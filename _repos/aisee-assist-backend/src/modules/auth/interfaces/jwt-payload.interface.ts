export interface JwtPayload {
    sub: number;
    username: string;
    role: string;
    iat?: number; // Issued at timestamp (seconds since epoch)
}
