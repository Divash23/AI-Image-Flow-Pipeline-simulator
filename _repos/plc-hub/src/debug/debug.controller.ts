import { Controller, Get } from '@nestjs/common';
import { DebugService, DebugStatus, DebugAdapters } from './debug.service';

/**
 * Debug endpoints for monitoring and diagnostics
 */
@Controller('debug')
export class DebugController {
    constructor(private debugService: DebugService) {}

    /**
     * GET /debug/status - Overall debug status
     */
    @Get('status')
    getStatus(): DebugStatus {
        return this.debugService.getStatus();
    }

    /**
     * GET /debug/adapters - Adapter details
     */
    @Get('adapters')
    getAdapters(): DebugAdapters {
        return this.debugService.getAdapters();
    }

    /**
     * GET /debug/signals - Current signal values
     */
    @Get('signals')
    getSignals(): Record<string, unknown> {
        return this.debugService.getSignals();
    }
}
