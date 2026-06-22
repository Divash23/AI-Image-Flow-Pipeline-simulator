import {
    WebSocketGateway as NestWebSocketGateway,
    WebSocketServer,
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    WsException,
} from '@nestjs/websockets';
import { Logger, Inject, forwardRef } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ExtendedError } from 'socket.io/dist/namespace';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '../config/config.service';
import { AuthService } from '../auth/auth.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { SocketUser } from './interfaces/socket-user.interface';

// Extend Socket type to include user data
interface AuthenticatedSocket extends Socket {
    data: {
        user?: SocketUser;
    };
}

@NestWebSocketGateway({
    cors: {
        origin: '*',
    },
})
export class WebsocketGateway
    implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
    @WebSocketServer()
    server!: Server;

    private readonly logger = new Logger(WebsocketGateway.name);

    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
        @Inject(forwardRef(() => AuthService))
        private readonly authService: AuthService,
        private readonly featureFlagsService: FeatureFlagsService,
    ) {}

    afterInit(server: Server) {
        this.logger.log('WebSocket Gateway initialized');

        // JWT authentication middleware
        server.use(
            async (
                socket: AuthenticatedSocket,
                next: (err?: ExtendedError) => void,
            ) => {
                try {
                    // If authentication feature is disabled, allow anonymous connections
                    if (!this.featureFlagsService.isAuthenticationEnabled()) {
                        this.logger.debug(
                            'Auth disabled, allowing anonymous connection',
                        );
                        next();
                        return;
                    }

                    // Extract token from auth object (secure) or query (fallback for transition)
                    const token =
                        (socket.handshake.auth?.token as string) ||
                        (socket.handshake.query?.token as string);

                    if (!token) {
                        this.logger.warn(
                            `Socket ${socket.id} connection rejected: No token provided`,
                        );
                        return next(
                            new WsException('UNAUTHORIZED: No token provided'),
                        );
                    }

                    // Verify JWT
                    let payload: JwtPayload;
                    try {
                        payload = this.jwtService.verify<JwtPayload>(token, {
                            secret: this.configService.auth.jwtSecret,
                        });
                    } catch {
                        this.logger.warn(
                            `Socket ${socket.id} connection rejected: Invalid token`,
                        );
                        return next(
                            new WsException('UNAUTHORIZED: Invalid token'),
                        );
                    }

                    // Verify user still exists
                    const user = await this.authService.findUserById(
                        payload.sub,
                    );
                    if (!user) {
                        this.logger.warn(
                            `Socket ${socket.id} connection rejected: User ${payload.sub} not found`,
                        );
                        return next(
                            new WsException('UNAUTHORIZED: User not found'),
                        );
                    }

                    // Check if token was issued before invalidation
                    if (user.tokenInvalidatedAt) {
                        const tokenIssuedAt = payload.iat
                            ? payload.iat * 1000
                            : 0;
                        if (tokenIssuedAt < user.tokenInvalidatedAt.getTime()) {
                            this.logger.warn(
                                `Socket ${socket.id} connection rejected: Token has been invalidated`,
                            );
                            return next(
                                new WsException(
                                    'UNAUTHORIZED: Token has been invalidated',
                                ),
                            );
                        }
                    }

                    // Attach user to socket data
                    socket.data.user = {
                        id: user.id,
                        username: user.username,
                        role: user.role,
                    };

                    next();
                } catch (error) {
                    this.logger.error(
                        `Socket auth error: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    );
                    next(
                        new WsException('UNAUTHORIZED: Authentication failed'),
                    );
                }
            },
        );
    }

    async handleConnection(client: AuthenticatedSocket) {
        const user = client.data.user;

        if (user) {
            // Authenticated user - join their personal room
            const userRoom = `user-${user.id}`;
            await client.join(userRoom);
            this.logger.log(
                `Client ${client.id} connected and joined room ${userRoom} (user: ${user.username})`,
            );
        } else {
            // Anonymous connection (auth disabled)
            this.logger.log(
                `Client ${client.id} connected (anonymous - auth disabled)`,
            );
        }

        // Emit healthcheck to confirm connection
        this.server.emit('healthcheck', 'OK');
    }

    handleDisconnect(client: AuthenticatedSocket) {
        const user = client.data.user;
        if (user) {
            this.logger.log(
                `Client ${client.id} disconnected (user: ${user.username})`,
            );
        } else {
            this.logger.log(`Client ${client.id} disconnected (anonymous)`);
        }
        // No cleanup needed - Socket.IO automatically removes socket from rooms
    }

    /**
     * Emit an event to a specific room
     */
    emitRoomEvent(
        room: string | string[],
        eventName: string,
        eventData?: unknown,
    ): boolean {
        this.logger.debug(
            `Emit room event: room=${JSON.stringify(room)} event=${eventName}`,
        );
        return this.server.to(room).emit(eventName, eventData);
    }

    /**
     * Emit an event to a specific user (all their connected sockets)
     */
    emitToUser(
        userId: number,
        eventName: string,
        eventData?: unknown,
    ): boolean {
        return this.emitRoomEvent(`user-${userId}`, eventName, eventData);
    }
}
