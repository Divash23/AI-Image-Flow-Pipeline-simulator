import {
    Body,
    Controller,
    Get,
    Logger,
    Post,
    Put,
    HttpException,
    HttpStatus,
} from '@nestjs/common';
import { ParameterSchema } from './interfaces/parameter.interface';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ComponentParametersService } from './component-parameters.service';

@ApiTags('component-parameters')
@Controller('component-parameters')
export class ComponentParametersController {
    private readonly logger = new Logger(ComponentParametersController.name);

    constructor(
        private readonly parametersService: ComponentParametersService,
    ) {}

    @Get('schema')
    @ApiOperation({ summary: 'Get parameter schema definition' })
    @ApiResponse({
        status: 200,
        description: 'Parameter schema retrieved successfully',
    })
    async getSchema() {
        return this.parametersService.getSchema();
    }

    @Put('schema')
    @ApiOperation({ summary: 'Save parameter schema definition (admin)' })
    @ApiResponse({
        status: 200,
        description: 'Parameter schema saved successfully',
    })
    async saveSchema(@Body() schema: ParameterSchema) {
        await this.parametersService.saveSchema(schema);
        return { success: true, message: 'Schema saved successfully' };
    }

    @Post('submit-active')
    @ApiOperation({
        summary: 'Submit parameters for the next inspection (pre-inspection)',
    })
    @ApiResponse({
        status: 200,
        description: 'Active parameters set successfully',
    })
    async submitActiveParameters(
        @Body()
        body: {
            parameters?: Record<string, any>;
            activeParameters?: Record<string, any>;
        },
    ) {
        const parameters = body.parameters ?? body.activeParameters;
        if (!parameters) {
            throw new HttpException(
                {
                    message: 'Validation failed',
                    errors: ['parameters are required'],
                },
                HttpStatus.BAD_REQUEST,
            );
        }

        const validationResult =
            await this.parametersService.validateParameters(parameters);

        if (!validationResult.valid) {
            throw new HttpException(
                {
                    message: 'Validation failed',
                    errors: validationResult.errors,
                },
                HttpStatus.BAD_REQUEST,
            );
        }

        const finalParameters =
            await this.parametersService.submitActiveParameters(parameters);

        return {
            success: true,
            message: 'Active parameters set for next inspection',
            parameters: finalParameters,
            activeParameters: finalParameters,
        };
    }

    @Get('active')
    @ApiOperation({ summary: 'Get currently active parameters' })
    @ApiResponse({
        status: 200,
        description: 'Active parameters retrieved',
    })
    async getActiveParameters() {
        const activeParameters = this.parametersService.getActiveParameters();
        return {
            parameters: activeParameters,
            activeParameters,
            schema: await this.parametersService.getSchema(),
        };
    }
}
