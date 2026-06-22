import {
    IsArray,
    IsBoolean,
    IsNumber,
    IsString,
    ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class SequenceSettingsDto {
    @ApiProperty()
    @IsNumber()
    setNr!: number;

    @ApiProperty()
    @IsNumber()
    sequencerSetNext!: number;

    @ApiProperty()
    @IsNumber()
    exposureTime_us!: number;

    @ApiProperty()
    @IsNumber()
    frameCount!: number;

    @ApiProperty()
    @IsNumber()
    horizontalBinningOrDecimation!: number;

    @ApiProperty()
    @IsNumber()
    verticalBinningOrDecimation!: number;
}

export class CameraSettingsDto {
    @ApiProperty()
    @IsNumber()
    exposureTime!: number;

    @ApiProperty()
    @IsString()
    pixelFormat!: string;

    @ApiProperty()
    @IsString()
    userSet!: string;

    @ApiProperty()
    @IsBoolean()
    exposureTimeTrigger!: boolean;

    @ApiProperty()
    @IsBoolean()
    exposureAuto!: boolean;

    @ApiProperty()
    @IsNumber()
    gain!: number;

    @ApiProperty()
    @IsNumber()
    mtu!: number;

    @ApiProperty()
    @IsBoolean()
    gainAuto!: boolean;

    @ApiProperty()
    @IsString()
    triggerSource!: string;

    @ApiProperty()
    @IsBoolean()
    triggerMode!: boolean;

    @ApiProperty()
    @IsNumber()
    binningHorizontal!: number;

    @ApiProperty()
    @IsNumber()
    binningVertical!: number;

    @ApiProperty()
    @IsNumber()
    acquisitionFrameRate!: number;

    @ApiProperty()
    @IsBoolean()
    reverseX!: boolean;

    @ApiProperty()
    @IsBoolean()
    reverseY!: boolean;

    @ApiProperty()
    @IsBoolean()
    sequencer!: boolean;

    @ApiProperty({ type: [SequenceSettingsDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => SequenceSettingsDto)
    sequences!: SequenceSettingsDto[];

    @ApiProperty()
    @IsBoolean()
    liveView!: boolean;
}
