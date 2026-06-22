import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExternalApiController } from './controllers/external-api.controller';
import { ExternalApiService } from './services/external-api.service';
import { InspectionResultEntity } from './entities/inspection-result.entity';
import { ExternalApiConfigModule } from './config/external-api-config.module';
import { ExternalApiConfigService } from './config/external-api-config.service';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';

@Module({
    imports: [
        ExternalApiConfigModule,
        TypeOrmModule.forRootAsync({
            imports: [ExternalApiConfigModule],
            useFactory: async (configService: ExternalApiConfigService) => ({
                type: 'mysql',
                host: configService.database.host,
                port: configService.database.port,
                username: configService.database.user,
                password: configService.database.pass,
                database: configService.database.name,
                entities: [InspectionResultEntity],
                synchronize: false,
                logging: ['error'],
                ssl: configService.database.ssl,
                namingStrategy: new SnakeNamingStrategy(),
            }),
            inject: [ExternalApiConfigService],
        }),
        TypeOrmModule.forFeature([InspectionResultEntity]),
    ],
    controllers: [ExternalApiController],
    providers: [ExternalApiService],
    exports: [ExternalApiService],
})
export class ExternalApiModule {}
