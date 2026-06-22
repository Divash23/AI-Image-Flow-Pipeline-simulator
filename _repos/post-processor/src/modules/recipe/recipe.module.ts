import { Module } from '@nestjs/common';
import { RecipeService } from './recipe.service';
import { ConfigModule } from '../config/config.module';

/**
 * Recipe module for Post-Processor
 * Handles loading and caching of recipes and evaluation profiles from files
 */
@Module({
  imports: [ConfigModule],
  providers: [RecipeService],
  exports: [RecipeService],
})
export class RecipeModule {}
