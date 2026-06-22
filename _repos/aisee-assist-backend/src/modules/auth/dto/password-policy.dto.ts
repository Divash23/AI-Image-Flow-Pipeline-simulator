import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class PasswordPolicyDto {
    @ApiProperty({ description: 'Minimum password length', example: 8 })
    @IsInt()
    @Min(6)
    @Max(128)
    minLength!: number;

    @ApiProperty({
        description: 'Require at least one uppercase letter',
        example: true,
    })
    @IsBoolean()
    requireUppercase!: boolean;

    @ApiProperty({
        description: 'Require at least one lowercase letter',
        example: true,
    })
    @IsBoolean()
    requireLowercase!: boolean;

    @ApiProperty({ description: 'Require at least one digit', example: true })
    @IsBoolean()
    requireDigit!: boolean;

    @ApiProperty({
        description: 'Require at least one special character',
        example: false,
    })
    @IsBoolean()
    requireSpecialChar!: boolean;
}

export class UpdatePasswordPolicyDto {
    @ApiPropertyOptional({ description: 'Minimum password length', example: 8 })
    @IsOptional()
    @IsInt()
    @Min(6)
    @Max(128)
    minLength?: number;

    @ApiPropertyOptional({
        description: 'Require at least one uppercase letter',
    })
    @IsOptional()
    @IsBoolean()
    requireUppercase?: boolean;

    @ApiPropertyOptional({
        description: 'Require at least one lowercase letter',
    })
    @IsOptional()
    @IsBoolean()
    requireLowercase?: boolean;

    @ApiPropertyOptional({ description: 'Require at least one digit' })
    @IsOptional()
    @IsBoolean()
    requireDigit?: boolean;

    @ApiPropertyOptional({
        description: 'Require at least one special character',
    })
    @IsOptional()
    @IsBoolean()
    requireSpecialChar?: boolean;
}
