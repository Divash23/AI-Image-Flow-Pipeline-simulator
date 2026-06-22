import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '../config/config.module';
import { ConfigService } from '../config/config.service';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { RedisModule } from '../redis/redis.module';
import { WebsocketModule } from '../websocket/websocket.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthSettingsService } from './auth-settings.service';
import { AuthPolicyService } from './auth-policy.service';
import { UserEntity } from './entities/user.entity';
import { AuthInterceptor } from './interceptors/auth.interceptor';

@Module({
    imports: [
        TypeOrmModule.forFeature([UserEntity]),
        JwtModule.registerAsync({
            imports: [ConfigModule],
            useFactory: (configService: ConfigService) => ({
                secret: configService.auth.jwtSecret,
                signOptions: { expiresIn: configService.auth.jwtExpiresIn },
            }),
            inject: [ConfigService],
        }),
        ConfigModule,
        FeatureFlagsModule,
        RedisModule,
        forwardRef(() => WebsocketModule),
    ],
    controllers: [AuthController],
    providers: [
        AuthService,
        AuthSettingsService,
        AuthPolicyService,
        AuthInterceptor,
    ],
    exports: [
        AuthService,
        AuthSettingsService,
        AuthPolicyService,
        AuthInterceptor,
        JwtModule,
    ],
})
export class AuthModule {}
