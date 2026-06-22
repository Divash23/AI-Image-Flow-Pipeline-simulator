import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingsService, UploadMode } from './settings.service';
import { SetUploadModeDto } from './dto/set-upload-mode.dto';

@ApiTags('Settings')
@Controller('settings')
export class SettingsController {
    constructor(private readonly settingsService: SettingsService) {}

    @Get('upload-mode')
    @ApiOperation({ summary: 'Get current upload mode' })
    getUploadMode(): { mode: UploadMode } {
        const mode = this.settingsService.getUploadMode();
        return { mode };
    }

    @Put('upload-mode')
    @ApiOperation({ summary: 'Set upload mode' })
    async setUploadMode(
        @Body() body: SetUploadModeDto,
    ): Promise<{ success: boolean; mode: UploadMode }> {
        await this.settingsService.setUploadMode(body.mode);
        return { success: true, mode: body.mode };
    }
}
