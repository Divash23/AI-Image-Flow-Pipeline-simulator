import { Controller, Logger, Inject } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { ConfigService } from '../../modules/config/config.service';
import { ComponentService } from './component.service';
import { ImageBuffer, MetaDataDto } from './component.interfaces';
import { RecipeService } from '../recipe/recipe.service';
import {
  RecipeLoadRequest,
  RecipeLoadResponse,
} from '../recipe/types/recipe.types';

@Controller('component')
export class ComponentController {
  readonly logger = new Logger(ComponentController.name);

  constructor(
    readonly componentService: ComponentService,
    @Inject(ConfigService) readonly configService: ConfigService,
    private readonly recipeService: RecipeService,
  ) {}

  @MessagePattern('tile')
  // data received from ZeroMQ is UNPARSED buffer and must be parsed appropriately
  // here it receives [imageFile, metaData]
  processData(data: [ImageBuffer, Buffer]) {
    return this.componentService.processData([
      data[0],
      JSON.parse(data[1].toString()) as MetaDataDto,
    ]);
  }

  @MessagePattern('recipe')
  // Handle recipe load request from PLC Hub
  // data received is [requestJson] buffer
  handleRecipeRequest(data: [Buffer]): RecipeLoadResponse {
    try {
      const request = JSON.parse(data[0].toString()) as RecipeLoadRequest;
      this.logger.log(
        `Recipe request received: recipeId=${request.recipeId}, triggerUid=${request.triggerUid}`,
      );
      return this.recipeService.handleRecipeLoadRequest(request);
    } catch (error) {
      this.logger.error(
        `Error parsing recipe request: ${(error as Error).message}`,
      );
      return {
        status: 'error',
        error: `Invalid request format: ${(error as Error).message}`,
      };
    }
  }
}
