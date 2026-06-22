import {
    Controller,
    Post,
    UseInterceptors,
    UploadedFile,
    BadRequestException,
    InternalServerErrorException,
    Logger,
    Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
    ApiTags,
    ApiOperation,
    ApiResponse,
    ApiConsumes,
    ApiBody,
} from '@nestjs/swagger';
import { ImageService } from './image.service';
import { UploadImageDto } from './dto/upload-image.dto';

@ApiTags('image')
@Controller('image')
export class ImageController {
    private readonly logger = new Logger(ImageController.name);

    constructor(private readonly imageService: ImageService) {}

    @Post('upload')
    @ApiOperation({
        summary: 'Upload an image to be processed by the vision system',
    })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'Image file to process (PNG, JPEG)',
                },
                componentId: {
                    type: 'string',
                    description: 'Optional component ID for the image',
                    example: 'component_123',
                },
                captureId: {
                    type: 'string',
                    description: 'Optional capture ID for the image',
                    example: 'capture_ABC123',
                },
                componentType: {
                    type: 'string',
                    description: 'Optional component type for the image',
                    example: 'sensor_type_01',
                },
            },
            required: ['file'],
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Image processed successfully',
        schema: {
            type: 'object',
            properties: {
                message: {
                    type: 'string',
                    example:
                        'Image processed and sent to vision system successfully',
                },
            },
        },
    })
    @ApiResponse({
        status: 400,
        description: 'No file uploaded or invalid parameters',
        schema: {
            type: 'object',
            properties: {
                message: {
                    type: 'string',
                    example: 'No file uploaded',
                },
                error: {
                    type: 'string',
                    example: 'Bad Request',
                },
                statusCode: {
                    type: 'number',
                    example: 400,
                },
            },
        },
    })
    @ApiResponse({
        status: 500,
        description: 'Failed to process image',
        schema: {
            type: 'object',
            properties: {
                message: {
                    type: 'string',
                    example: 'Failed to process image: Error message',
                },
                error: {
                    type: 'string',
                    example: 'Internal Server Error',
                },
                statusCode: {
                    type: 'number',
                    example: 500,
                },
            },
        },
    })
    @UseInterceptors(FileInterceptor('file'))
    async uploadImage(
        @UploadedFile() file: Express.Multer.File,
        @Body() uploadDto: UploadImageDto,
    ): Promise<{ message: string }> {
        if (!file) {
            this.logger.error('No file uploaded');
            throw new BadRequestException('No file uploaded');
        }

        try {
            await this.imageService.sendImageToZeroMq(file, uploadDto);
            return {
                message:
                    'Image processed and sent to vision system successfully',
            };
        } catch (error) {
            this.logger.error('Error processing image:', error);
            throw new InternalServerErrorException(
                `Failed to process image: ${(error as Error).message}`,
            );
        }
    }
}
