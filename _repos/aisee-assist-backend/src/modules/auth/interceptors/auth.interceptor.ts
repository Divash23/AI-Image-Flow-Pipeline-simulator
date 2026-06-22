import {
    Injectable,
    NestInterceptor,
    ExecutionContext,
    CallHandler,
    UnauthorizedException,
    ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '../../config/config.service';
import { FeatureFlagsService } from '../../feature-flags/feature-flags.service';
import { AuthService } from '../auth.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { UserRole } from '../entities/user.entity';

@Injectable()
export class AuthInterceptor implements NestInterceptor {
    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
        private readonly featureFlagsService: FeatureFlagsService,
        private readonly authService: AuthService,
        private readonly reflector: Reflector,
    ) {}

    async intercept(
        context: ExecutionContext,
        next: CallHandler,
    ): Promise<Observable<any>> {
        // Only apply to HTTP requests — skip WebSocket and other contexts
        if (context.getType() !== 'http') {
            return next.handle();
        }

        // If authentication feature is disabled, allow all requests
        if (!this.featureFlagsService.isAuthenticationEnabled()) {
            return next.handle();
        }

        // Allow routes marked with @Public()
        const isPublic = this.reflector.getAllAndOverride<boolean>(
            IS_PUBLIC_KEY,
            [context.getHandler(), context.getClass()],
        );
        if (isPublic) {
            return next.handle();
        }

        const request = context.switchToHttp().getRequest();
        const authHeader = request.headers.authorization;

        if (!authHeader?.startsWith('Bearer ')) {
            throw new UnauthorizedException(
                'Missing or invalid authorization header',
            );
        }

        const token = authHeader.substring(7);

        try {
            const payload = this.jwtService.verify<JwtPayload>(token, {
                secret: this.configService.auth.jwtSecret,
            });

            // Validate user still exists
            const user = await this.authService.findUserById(payload.sub);
            if (!user) {
                throw new UnauthorizedException('User not found');
            }

            // Check if token was issued before invalidation
            if (user.tokenInvalidatedAt) {
                const tokenIssuedAt = payload.iat ? payload.iat * 1000 : 0;
                if (tokenIssuedAt < user.tokenInvalidatedAt.getTime()) {
                    throw new UnauthorizedException(
                        'Token has been invalidated',
                    );
                }
            }

            // Attach user to request
            request.user = {
                id: user.id,
                username: user.username,
                role: user.role,
            };

            // Check role requirements (previously in RolesGuard, but guards run before interceptors)
            const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
                ROLES_KEY,
                [context.getHandler(), context.getClass()],
            );

            if (requiredRoles && requiredRoles.length > 0) {
                const hasRequiredRole = requiredRoles.some(
                    role => user.role === role,
                );
                if (!hasRequiredRole) {
                    throw new ForbiddenException(
                        'Insufficient permissions - requires: ' +
                            requiredRoles.join(' or '),
                    );
                }
            }

            return next.handle();
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                throw error;
            }
            if (error instanceof ForbiddenException) {
                throw error;
            }
            throw new UnauthorizedException('Invalid or expired token');
        }
    }
}
