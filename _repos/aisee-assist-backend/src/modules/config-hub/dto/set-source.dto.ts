import {
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    IsUrl,
} from 'class-validator';

export class SetSourceDto {
    @IsUrl({ require_tld: false })
    tenantUrl!: string;

    @IsString()
    @IsNotEmpty()
    username!: string;

    @IsString()
    @IsNotEmpty()
    password!: string;

    @IsOptional()
    @IsNumber()
    projectId?: number;

    @IsOptional()
    @IsString()
    modelUuid?: string;

    @IsOptional()
    @IsNumber()
    modelEpoch?: number;
}
