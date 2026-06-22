import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class NetworkCheckConfigDto {
    @ApiProperty({
        description: 'Whether internet connectivity check is enabled',
        example: true,
    })
    internetCheckEnabled!: boolean;

    @ApiProperty({
        description: 'Whether DNS resolution check is enabled',
        example: true,
    })
    dnsCheckEnabled!: boolean;

    @ApiProperty({
        description: 'Whether Tailscale VPN check is enabled',
        example: true,
    })
    tailscaleCheckEnabled!: boolean;
}

export class UpdateNetworkCheckConfigDto {
    @ApiPropertyOptional({
        description: 'Whether internet connectivity check is enabled',
        example: true,
    })
    @IsOptional()
    @IsBoolean()
    internetCheckEnabled?: boolean;

    @ApiPropertyOptional({
        description: 'Whether DNS resolution check is enabled',
        example: true,
    })
    @IsOptional()
    @IsBoolean()
    dnsCheckEnabled?: boolean;

    @ApiPropertyOptional({
        description: 'Whether Tailscale VPN check is enabled',
        example: true,
    })
    @IsOptional()
    @IsBoolean()
    tailscaleCheckEnabled?: boolean;
}
