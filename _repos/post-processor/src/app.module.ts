import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { AppBootstrap } from './app.bootstrap';
import { ComponentModule } from './modules/component/component.module';
import { ConfigModule } from './modules/config/config.module';
import { ConfigService } from './modules/config/config.service';
import { RedisModule } from './modules/redis/redis.module';
import { ZeroMqModule } from './modules/zeromq/zeromq.module';

@Module({})
export class AppModule {
  static register(): DynamicModule {
    return {
      module: AppModule,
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
        RedisModule,
        ZeroMqModule,
        ComponentModule,
      ],
      providers: [AppBootstrap],
      controllers: [],
    };
  }
}
