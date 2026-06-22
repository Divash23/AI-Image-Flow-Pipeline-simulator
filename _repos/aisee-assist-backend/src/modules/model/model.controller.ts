import {
    Controller,
    Post,
    UploadedFile,
    UseInterceptors,
    BadRequestException,
    InternalServerErrorException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ModelService } from './model.service';
import {
    ApiTags,
    ApiConsumes,
    ApiBody,
    ApiOperation,
    ApiResponse,
} from '@nestjs/swagger';

@ApiTags('model')
@Controller('model')
export class ModelController {
    constructor(private readonly modelService: ModelService) {}

    @Post()
    @ApiOperation({
        summary: 'Upload a model file',
        description:
            'Upload a new model file (must be a ZIP file). This will also restart the engine to reload the model.',
    })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'The model file to upload (ZIP format)',
                },
            },
            required: ['file'],
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Model uploaded and engine restarted successfully',
        schema: {
            type: 'string',
            example: 'Uploaded',
        },
    })
    @ApiResponse({
        status: 400,
        description: 'Bad request - No file uploaded or invalid file format',
        schema: {
            type: 'object',
            properties: {
                message: {
                    type: 'string',
                    example: 'No file uploaded.',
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
        description: 'Internal server error during upload or engine restart',
        schema: {
            type: 'object',
            properties: {
                message: {
                    type: 'string',
                    example:
                        'Internal Error in Backend: Failed to restart engine',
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
    async uploadModel(@UploadedFile() file: Express.Multer.File) {
        if (!file) {
            throw new BadRequestException('No file uploaded.');
        }

        if (!file.originalname.endsWith('.zip')) {
            throw new BadRequestException('Only zip files are allowed');
        }

        try {
            await this.modelService.saveModel(file);
            return 'Uploaded';
        } catch (error) {
            throw new InternalServerErrorException(
                `Internal Error in Backend: ${(error as Error).message}`,
            );
        }
    }
}
