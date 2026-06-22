import { Controller, Get, Patch, Body } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { NetworkService } from './network.service';
import { NetworkStatusResponseDto } from './dto/network-status.dto';
import {
    NetworkCheckConfigDto,
    UpdateNetworkCheckConfigDto,
} from './dto/network-check-config.dto';

@Controller('network')
export class NetworkController {
    constructor(private readonly networkService: NetworkService) {}

    @Get('status')
    @ApiOperation({
        summary: 'Get network status',
        description:
            'Retrieves detailed status of all network interfaces, connectivity, DNS, and Tailscale VPN',
    })
    @ApiResponse({
        status: 200,
        description: 'Network status retrieved successfully',
        type: NetworkStatusResponseDto,
    })
    async getNetworkStatus() {
        return await this.networkService.getNetworkStatus();
    }

    @Get('checks/config')
    @ApiOperation({
        summary: 'Get network check configuration',
        description:
            'Retrieves the configuration for which network checks are enabled or disabled',
    })
    @ApiResponse({
        status: 200,
        description: 'Network check configuration retrieved successfully',
        type: NetworkCheckConfigDto,
    })
    async getNetworkCheckConfig(): Promise<NetworkCheckConfigDto> {
        return await this.networkService.getNetworkCheckConfig();
    }

    @Patch('checks/config')
    @ApiOperation({
        summary: 'Update network check configuration',
        description:
            'Updates the configuration for which network checks are enabled or disabled',
    })
    @ApiResponse({
        status: 200,
        description: 'Network check configuration updated successfully',
        type: NetworkCheckConfigDto,
    })
    async updateNetworkCheckConfig(
        @Body() dto: UpdateNetworkCheckConfigDto,
    ): Promise<NetworkCheckConfigDto> {
        return await this.networkService.updateNetworkCheckConfig(dto);
    }
}
