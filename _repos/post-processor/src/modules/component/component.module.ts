import { Module } from '@nestjs/common';
import { ComponentService } from './component.service';
import { ComponentController } from './component.controller';
import { ConfigModule } from '../config/config.module';
import { RedisModule } from '../redis/redis.module';
import { ZeroMqModule } from '../zeromq/zeromq.module';
import { RecipeModule } from '../recipe/recipe.module';
import { ThresholdOverrideModule } from '../threshold-override/threshold-override.module';

@Module({
  imports: [
    ConfigModule,
    RedisModule,
    ZeroMqModule,
    RecipeModule,
    ThresholdOverrideModule,
  ],
  controllers: [ComponentController],
  providers: [ComponentService],
  exports: [ComponentService],
})
export class ComponentModule {}
