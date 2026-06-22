import {
    Body,
    Controller,
    Get,
    Post,
    Put,
    UseInterceptors,
} from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiOperation,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { AuthInterceptor } from '../auth/interceptors/auth.interceptor';
import { Roles } from '../auth/decorators/roles.decorator';
import { AzureStorageService } from './azure-storage.service';
import {
    AzureStorageConfigDto,
    UpdateAzureStorageConfigDto,
    TestAzureConnectionDto,
    StorageModeDto,
    UpdateStorageModeDto,
} from './dto/azure-storage.dto';

@ApiTags('Storage')
@Controller('settings/storage')
@UseInterceptors(AuthInterceptor)
@Roles('admin')
@ApiBearerAuth()
export class AzureStorageController {
    constructor(private readonly azureStorageService: AzureStorageService) {}

    @Get('azure-config')
    @ApiOperation({ summary: 'Get Azure storage configuration (key masked)' })
    @ApiResponse({ status: 200, type: AzureStorageConfigDto })
    async getConfig(): Promise<AzureStorageConfigDto> {
        return this.azureStorageService.getConfig();
    }

    @Put('azure-config')
    @ApiOperation({ summary: 'Update Azure storage configuration' })
    @ApiResponse({ status: 200, type: AzureStorageConfigDto })
    async updateConfig(
        @Body() dto: UpdateAzureStorageConfigDto,
    ): Promise<AzureStorageConfigDto> {
        return this.azureStorageService.updateConfig(dto);
    }

    @Post('azure-config/test')
    @ApiOperation({ summary: 'Test Azure Blob Storage connection' })
    @ApiResponse({ status: 200, description: 'Connection test result' })
    async testConnection(
        @Body() dto: TestAzureConnectionDto,
    ): Promise<{ success: boolean; message: string }> {
        return this.azureStorageService.testConnection(dto);
    }

    @Get('mode')
    @ApiOperation({ summary: 'Get current storage mode (local or azure)' })
    @ApiResponse({ status: 200, type: StorageModeDto })
    async getStorageMode(): Promise<StorageModeDto> {
        return this.azureStorageService.getStorageMode();
    }

    @Put('mode')
    @ApiOperation({ summary: 'Set storage mode (local or azure)' })
    @ApiResponse({ status: 200, type: StorageModeDto })
    async updateStorageMode(
        @Body() dto: UpdateStorageModeDto,
    ): Promise<StorageModeDto> {
        return this.azureStorageService.updateStorageMode(dto);
    }
}
