import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { WebsocketService } from '../websocket/websocket.service';
import {
    AuthSettingsDto,
    UpdateAuthSettingsDto,
} from './dto/auth-settings.dto';

const AUTH_SETTINGS_KEY = 'auth:settings';

@Injectable()
export class AuthSettingsService {
    constructor(
        private readonly redisService: RedisService,
        @Inject(forwardRef(() => WebsocketService))
        private readonly websocketService: WebsocketService,
    ) {}

    private getDefaultSettings(): AuthSettingsDto {
        return {
            sessionTimeoutMinutes: 0, // Disabled by default
        };
    }

    async getSettings(): Promise<AuthSettingsDto> {
        const exists = await this.redisService.exists(AUTH_SETTINGS_KEY);
        if (!exists) {
            return this.getDefaultSettings();
        }

        const data = await this.redisService.getHash(AUTH_SETTINGS_KEY);
        return this.parseSettings(data);
    }

    async updateSettings(dto: UpdateAuthSettingsDto): Promise<AuthSettingsDto> {
        const current = await this.getSettings();

        const updated: AuthSettingsDto = {
            sessionTimeoutMinutes:
                dto.sessionTimeoutMinutes ?? current.sessionTimeoutMinutes,
        };

        await this.redisService.setHash(AUTH_SETTINGS_KEY, {
            sessionTimeoutMinutes: updated.sessionTimeoutMinutes.toString(),
            updatedAt: new Date().toISOString(),
        });

        // Broadcast settings change to all connected clients
        this.websocketService.emitAuthSettingsChanged({
            sessionTimeoutMinutes: updated.sessionTimeoutMinutes,
        });

        return updated;
    }

    private parseSettings(data: Record<string, string>): AuthSettingsDto {
        return {
            sessionTimeoutMinutes: parseInt(
                data.sessionTimeoutMinutes || '0',
                10,
            ),
        };
    }
}
