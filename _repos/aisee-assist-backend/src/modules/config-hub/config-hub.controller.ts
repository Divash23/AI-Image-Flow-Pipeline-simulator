import {
    Body,
    Controller,
    Get,
    Post,
    Put,
    UseInterceptors,
} from '@nestjs/common';
import { ConfigHubService } from './config-hub.service';
import { SetSourceDto } from './dto/set-source.dto';
import { AuthInterceptor } from '../auth/interceptors/auth.interceptor';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('api/config-hub')
@UseInterceptors(AuthInterceptor)
@Roles('admin')
export class ConfigHubController {
    constructor(private readonly configHubService: ConfigHubService) {}

    @Get('status')
    getStatus() {
        return this.configHubService.getStatus();
    }

    @Get('source')
    getSource() {
        return this.configHubService.getSource();
    }

    @Put('source')
    setSource(@Body() dto: SetSourceDto) {
        return this.configHubService.setSource(dto);
    }

    @Post('refetch')
    triggerRefetch() {
        return this.configHubService.triggerRefetch();
    }

    @Get('projects')
    getProjects() {
        return this.configHubService.getProjects();
    }

    @Get('models')
    getModels() {
        return this.configHubService.getModels();
    }

    @Get('redis-payload')
    getRedisPayload() {
        return this.configHubService.getRedisPayload();
    }

    @Put('labels')
    setLabels(@Body() labels: Record<string, string>) {
        return this.configHubService.setLabels(labels);
    }

    @Get('hidden-labels')
    getHiddenLabels() {
        return this.configHubService.getHiddenLabels();
    }

    @Put('hidden-labels')
    setHiddenLabels(@Body() hiddenLabels: string[]) {
        return this.configHubService.setHiddenLabels(hiddenLabels);
    }
}
