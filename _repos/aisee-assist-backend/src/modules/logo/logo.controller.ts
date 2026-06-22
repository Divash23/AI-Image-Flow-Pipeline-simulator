import {
    Controller,
    Get,
    Res,
    NotFoundException,
    Logger,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { ConfigService } from '../config/config.service';

@ApiTags('logo')
@Controller('logo')
export class LogoController {
    private readonly logger = new Logger(LogoController.name);

    constructor(private readonly configService: ConfigService) {}

    @Get()
    @ApiOperation({ summary: 'Get application logo' })
    @ApiResponse({
        status: 200,
        description: 'Logo file returned successfully',
    })
    @ApiResponse({
        status: 404,
        description: 'Logo not found or path not set',
    })
    async getLogo(@Res() res: Response): Promise<void> {
        const logoPath = this.configService.storage.logoPath;

        if (!logoPath) {
            this.logger.warn('No logo path set in configuration');
            throw new NotFoundException('No logo path set');
        }

        try {
            res.sendFile(logoPath, { root: '/app/' });
            this.logger.debug(`Logo served from path: ${logoPath}`);
        } catch (error) {
            this.logger.error(`Error serving logo file: ${error}`);
            throw new NotFoundException('Logo file not found');
        }
    }
}
