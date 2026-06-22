import { Controller, Post, Get, Body } from '@nestjs/common';
import { HubControlService } from './hub-control.service';
import { HubOverrideService, Override } from './hub-override.service';

interface InjectDto {
    path: string;
    value: unknown;
}

interface OverrideDto {
    path: string;
    value: unknown;
    active: boolean;
}

@Controller('api/hub')
export class HubControlController {
    constructor(
        private readonly hubControlService: HubControlService,
        private readonly hubOverrideService: HubOverrideService,
    ) {}

    /**
     * POST /api/hub/inject
     * Inject an inbound signal (simulate PLC input from the commissioning UI).
     */
    @Post('inject')
    inject(@Body() body: InjectDto): { ok: boolean } {
        this.hubControlService.injectSignal(body.path, body.value);
        return { ok: true };
    }

    /**
     * POST /api/hub/override
     * Set or clear an override for an outbound signal (force output to PLC).
     */
    @Post('override')
    override(@Body() body: OverrideDto): { ok: boolean } {
        this.hubOverrideService.setOverride(body.path, body.value, body.active);
        return { ok: true };
    }

    /**
     * GET /api/hub/overrides
     * Get all active overrides.
     */
    @Get('overrides')
    getOverrides(): { overrides: Override[] } {
        return { overrides: this.hubOverrideService.getAllOverrides() };
    }
}
