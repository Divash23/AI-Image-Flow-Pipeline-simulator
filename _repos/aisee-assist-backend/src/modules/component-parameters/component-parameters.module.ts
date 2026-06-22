import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComponentParametersController } from './component-parameters.controller';
import { ComponentParametersService } from './component-parameters.service';
import { ComponentParametersSchemaEntity } from './component-parameters-schema.entity';

@Module({
    imports: [TypeOrmModule.forFeature([ComponentParametersSchemaEntity])],
    controllers: [ComponentParametersController],
    providers: [ComponentParametersService],
    exports: [ComponentParametersService],
})
export class ComponentParametersModule {}
