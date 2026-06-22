import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PlcDiagnosticsController } from './plc-diagnostics.controller';
import { PlcDiagnosticsService } from './plc-diagnostics.service';
import { PlcDiagnosticsTrafficGateway } from './plc-diagnostics-traffic.gateway';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { AuthModule } from '../auth/auth.module';
import { ConfigModule } from '../config/config.module';
import { ConfigService } from '../config/config.service';
import { ZeroMqModule } from '../zeromq/zeromq.module';

@Module({
    imports: [
        FeatureFlagsModule,
        AuthModule,
        ConfigModule,
        ZeroMqModule,
        JwtModule.registerAsync({
            imports: [ConfigModule],
            useFactory: (configService: ConfigService) => ({
                secret: configService.auth.jwtSecret,
                signOptions: { expiresIn: configService.auth.jwtExpiresIn },
            }),
            inject: [ConfigService],
        }),
    ],
    controllers: [PlcDiagnosticsController],
    providers: [PlcDiagnosticsService, PlcDiagnosticsTrafficGateway],
    exports: [PlcDiagnosticsService, PlcDiagnosticsTrafficGateway],
})
export class PlcDiagnosticsModule {}
