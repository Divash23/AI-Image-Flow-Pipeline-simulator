import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class AuthSettingsDto {
    @ApiProperty({
        description: 'Session timeout in minutes (0 = disabled)',
        example: 15,
    })
    sessionTimeoutMinutes!: number;
}

export class UpdateAuthSettingsDto {
    @ApiPropertyOptional({
        description:
            'Session timeout in minutes (0 = disabled, max 480 = 8 hours)',
        example: 15,
    })
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(480)
    sessionTimeoutMinutes?: number;
}
