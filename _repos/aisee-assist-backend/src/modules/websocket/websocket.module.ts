import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { WebsocketGateway } from './websocket.gateway';
import { WebsocketService } from './websocket.service';
import { SequenceEventRelayService } from './sequence-event-relay.service';
import { ConfigModule } from '../config/config.module';
import { ConfigService } from '../config/config.service';
import { AuthModule } from '../auth/auth.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { RedisModule } from '../redis/redis.module';

@Module({
    imports: [
        ConfigModule,
        RedisModule,
        forwardRef(() => AuthModule),
        FeatureFlagsModule,
        JwtModule.registerAsync({
            imports: [ConfigModule],
            useFactory: (configService: ConfigService) => ({
                secret: configService.auth.jwtSecret,
                signOptions: { expiresIn: configService.auth.jwtExpiresIn },
            }),
            inject: [ConfigService],
        }),
    ],
    providers: [WebsocketGateway, WebsocketService, SequenceEventRelayService],
    exports: [WebsocketService],
})
export class WebsocketModule {}
