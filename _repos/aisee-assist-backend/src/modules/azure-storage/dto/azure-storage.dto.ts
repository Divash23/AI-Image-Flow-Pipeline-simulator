import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class AzureStorageConfigDto {
    @ApiProperty({ example: 'mystorageaccount', required: false })
    accountName?: string;

    @ApiProperty({
        description: 'Account key (returned masked as *** except for owner)',
        required: false,
    })
    accountKey?: string;

    @ApiProperty({ example: 'aisee-images', required: false })
    containerName?: string;

    @ApiProperty({ example: false })
    isEnabled!: boolean;
}

export class UpdateAzureStorageConfigDto {
    @ApiProperty({ example: 'mystorageaccount', required: false })
    @IsOptional()
    @IsString()
    accountName?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    accountKey?: string;

    @ApiProperty({ example: 'aisee-images', required: false })
    @IsOptional()
    @IsString()
    containerName?: string;

    @ApiProperty({ example: false, required: false })
    @IsOptional()
    @IsBoolean()
    isEnabled?: boolean;
}

export class TestAzureConnectionDto {
    @ApiProperty({ example: 'mystorageaccount' })
    @IsString()
    accountName!: string;

    @ApiProperty({
        required: false,
        description: 'Pass *** to use the stored key',
    })
    @IsOptional()
    @IsString()
    accountKey?: string;

    @ApiProperty({ example: 'aisee-images' })
    @IsString()
    containerName!: string;
}

export class StorageModeDto {
    @ApiProperty({ enum: ['local', 'azure'], example: 'local' })
    mode!: 'local' | 'azure';
}

export class UpdateStorageModeDto {
    @ApiProperty({ enum: ['local', 'azure'], example: 'local' })
    @IsString()
    mode!: 'local' | 'azure';
}
