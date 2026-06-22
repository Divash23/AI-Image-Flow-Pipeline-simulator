import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { FrontendController } from './frontend.controller';

@Module({
    imports: [
        ServeStaticModule.forRoot({
            rootPath: join(__dirname, '..', '..', 'client', 'dist', 'client'),
            serveRoot: '/commissioning',
            serveStaticOptions: {
                index: false,
            },
        }),
    ],
    controllers: [FrontendController],
})
export class FrontendModule {}
