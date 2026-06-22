import {
    Controller,
    Get,
    Post,
    Body,
    Param,
    HttpCode,
    HttpStatus,
    BadRequestException,
    ServiceUnavailableException,
} from '@nestjs/common';
import { HttpAdapterService } from './http-adapter.service';
import { BASE_PATH, VALID_INBOUND_PATHS } from './constants/endpoints';
import { InboundSignalEvent } from '../../core/interfaces/protocol-adapter.interface';
import { OutboundSignals } from '../../core/types/outbound-signals.type';

/**
 * HTTP REST API Controller for PLC Hub signals
 * Provides GET endpoints for outbound signals and POST endpoints for inbound signals
 */
@Controller(BASE_PATH)
export class HttpController {
    constructor(private httpAdapter: HttpAdapterService) {}

    private ensureAdapterConnected(): void {
        if (!this.httpAdapter.isConnected) {
            throw new ServiceUnavailableException(
                'HTTP adapter is not enabled. Set HUB_ADAPTER_HTTP_ENABLED=true to activate it.',
            );
        }
    }

    // ========================================
    // Outbound Signal Endpoints (Hub → PLC)
    // ========================================

    /**
     * GET /api/http/signals
     * Get all outbound signals
     */
    @Get('signals')
    getAllSignals(): OutboundSignals {
        this.ensureAdapterConnected();
        return this.httpAdapter.getOutboundSignals();
    }

    /**
     * GET /api/http/signals/system
     * Get system signals
     */
    @Get('signals/system')
    getSystemSignals(): OutboundSignals['system'] {
        this.ensureAdapterConnected();
        return this.httpAdapter.getOutboundSignals().system;
    }

    /**
     * GET /api/http/signals/inspection
     * Get inspection signals
     */
    @Get('signals/inspection')
    getInspectionSignals(): OutboundSignals['inspection'] {
        this.ensureAdapterConnected();
        return this.httpAdapter.getOutboundSignals().inspection;
    }

    /**
     * GET /api/http/signals/result
     * Get result signals
     */
    @Get('signals/result')
    getResultSignals(): OutboundSignals['result'] {
        this.ensureAdapterConnected();
        return this.httpAdapter.getOutboundSignals().result;
    }

    /**
     * GET /api/http/signals/:category/:signal
     * Get specific signal value
     * Examples:
     *   /api/http/signals/system/state
     *   /api/http/signals/result/overallState
     */
    @Get('signals/:category/:signal')
    getSignal(
        @Param('category') category: string,
        @Param('signal') signal: string,
    ): { path: string; value: unknown } {
        this.ensureAdapterConnected();
        const path = `${category}.${signal}`;
        const value = this.httpAdapter.getSignalValue(path);

        if (value === undefined) {
            throw new BadRequestException(`Unknown signal path: ${path}`);
        }

        return {
            path,
            value,
        };
    }

    // ========================================
    // Inbound Signal Endpoints (PLC → Hub)
    // ========================================

    /**
     * POST /api/http/signals/inbound
     * Send inbound signal to Hub
     * Body: { "path": "control.trigger", "value": true }
     */
    @Post('signals/inbound')
    @HttpCode(HttpStatus.OK)
    postInboundSignal(@Body() body: { path: string; value: unknown }): InboundSignalEvent {
        this.ensureAdapterConnected();

        // Validate signal path
        if (!body.path || typeof body.path !== 'string') {
            throw new BadRequestException('Invalid request: missing or invalid "path" field');
        }

        if (!VALID_INBOUND_PATHS.includes(body.path as (typeof VALID_INBOUND_PATHS)[number])) {
            throw new BadRequestException(
                `Invalid signal path: ${body.path}. Valid paths: ${VALID_INBOUND_PATHS.join(', ')}`,
            );
        }

        // Create inbound signal event
        const signal: InboundSignalEvent = {
            path: body.path,
            value: body.value,
            timestamp: new Date(),
        };

        // Emit signal through adapter
        this.httpAdapter.emitInboundSignal(signal);

        return signal;
    }
}
