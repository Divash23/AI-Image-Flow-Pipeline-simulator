import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from './modules/config/config.module';
import { ConfigService } from './modules/config/config.service';
import { InspectionResultModule } from './modules/inspection-result/inspection-result.module';
import { CameraModule } from './modules/camera/camera.module';
import { HealthModule } from './modules/health/health.module';
import { WebsocketModule } from './modules/websocket/websocket.module';
import { ImageModule } from './modules/image/image.module';
import { ComponentModule } from './modules/component/component.module';
import { RedisModule } from './modules/redis/redis.module';
import { ZeroMqModule } from './modules/zeromq/zeromq.module';
import { DockerModule } from './modules/docker/docker.module';
import { ModelModule } from './modules/model/model.module';
import { ManualInspectionModule } from './modules/manual-inspection/manual-inspection.module';
import { LogoModule } from './modules/logo/logo.module';
import { ImageResultLabelModule } from './modules/image-result-label/image-result-label.module';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { NetworkModule } from './modules/network/network.module';
import { DataRetentionModule } from './modules/data-retention/data-retention.module';
import { StatisticsModule } from './modules/statistics/statistics.module';
import { OeeModule } from './modules/oee/oee.module';
import { SettingsModule } from './modules/settings/settings.module';
import { FeatureFlagsModule } from './modules/feature-flags/feature-flags.module';
import { AuthModule } from './modules/auth/auth.module';
import { RecipeModule } from './modules/recipe/recipe.module';
import { ExportDataModule } from './modules/export-data/export-data.module';
import { ThresholdConfigModule } from './modules/threshold-config/threshold-config.module';
import { ComponentParametersModule } from './modules/component-parameters/component-parameters.module';
import { PlcDiagnosticsModule } from './modules/plc-diagnostics/plc-diagnostics.module';
import { SequenceModule } from './modules/sequence/sequence.module';
import { AzureStorageModule } from './modules/azure-storage/azure-storage.module';
import { ConfigHubModule } from './modules/config-hub/config-hub.module';
import { AuthInterceptor } from './modules/auth/interceptors/auth.interceptor';

@Module({
    imports: [
        ConfigModule,
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: async (configService: ConfigService) => ({
                type: 'mysql',
                host: configService.database.host,
                port: configService.database.port,
                username: configService.database.user,
                password: configService.database.pass,
                database: configService.database.name,
                entities: [__dirname + '/**/*.entity{.ts,.js}'],
                synchronize: false,
                logging: ['error'],
                ssl: configService.database.ssl,
                migrationsRun: true,
                migrationsTableName: '___migrations',
                migrations: [__dirname + '/migrations/**/*{.ts,.js}'],
                namingStrategy: new SnakeNamingStrategy(),
            }),
            inject: [ConfigService],
        }),
        InspectionResultModule,
        CameraModule,
        HealthModule,
        WebsocketModule,
        ImageModule,
        ComponentModule,
        RedisModule,
        ZeroMqModule,
        ModelModule,
        DockerModule,
        ManualInspectionModule,
        LogoModule,
        ImageResultLabelModule,
        NetworkModule,
        DataRetentionModule,
        StatisticsModule,
        OeeModule,
        SettingsModule,
        FeatureFlagsModule,
        AuthModule,
        RecipeModule,
        ExportDataModule,
        ThresholdConfigModule,
        ComponentParametersModule,
        PlcDiagnosticsModule,
        SequenceModule,
        AzureStorageModule,
        ConfigHubModule,
    ],
    controllers: [],
    providers: [
        {
            provide: APP_INTERCEPTOR,
            useClass: AuthInterceptor,
        },
    ],
})
export class AppModule {}
