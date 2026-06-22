import { Module } from '@nestjs/common';
import { RecipeController } from './recipe.controller';
import { RecipeService } from './recipe.service';
import { RedisModule } from '../redis/redis.module';

/**
 * Recipe module for managing recipes and evaluation profiles
 * Provides CRUD operations for factory and custom recipes
 */
@Module({
    imports: [RedisModule],
    controllers: [RecipeController],
    providers: [RecipeService],
    exports: [RecipeService],
})
export class RecipeModule {}
