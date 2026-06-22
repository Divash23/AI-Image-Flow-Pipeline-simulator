import { ApiProperty } from '@nestjs/swagger';

export class HourlyProductionDto {
    @ApiProperty({ description: 'Hour of the day' })
    hour!: string;

    @ApiProperty({ description: 'Actual production count for the hour' })
    production!: number;

    @ApiProperty({ description: 'Target production count for the hour' })
    target!: number;

    @ApiProperty({
        description: 'Production status compared to target',
        enum: ['on-track', 'behind'],
    })
    status!: 'on-track' | 'behind';
}

export class DefectTypesDto {
    @ApiProperty({ description: 'Defect type name' })
    name!: string;

    @ApiProperty({ description: 'Count of defects of this type' })
    value!: number;
}

export class PartsQualityDto {
    @ApiProperty({ description: 'Count of parts without defects' })
    okParts!: number;

    @ApiProperty({ description: 'Count of parts with defects' })
    defectParts!: number;
}

export class OeeTrendsDto {
    @ApiProperty({
        description: 'Historical availability values',
        type: [Number],
    })
    availability!: number[];

    @ApiProperty({
        description: 'Historical performance values',
        type: [Number],
    })
    performance!: number[];

    @ApiProperty({ description: 'Historical quality values', type: [Number] })
    quality!: number[];

    @ApiProperty({ description: 'Historical OEE values', type: [Number] })
    oee!: number[];
}

export class OeeDataDto {
    @ApiProperty({ description: 'Overall OEE percentage' })
    oee!: number;

    @ApiProperty({ description: 'Equipment availability percentage' })
    availability!: number;

    @ApiProperty({ description: 'Performance percentage' })
    performance!: number;

    @ApiProperty({ description: 'Quality percentage' })
    quality!: number;

    @ApiProperty({ description: 'Historical trends for OEE metrics' })
    trends!: OeeTrendsDto;
}

// Converting interface to class with API decorators
export class PartsQualityData {
    @ApiProperty({ description: 'Count of parts without defects' })
    okParts!: number;

    @ApiProperty({ description: 'Count of parts with defects' })
    defectParts!: number;
}

export class TimeValueDto {
    @ApiProperty({ description: 'Hours value' })
    hours!: number;

    @ApiProperty({ description: 'Minutes value' })
    minutes!: number;
}

export class StatisticsResponseDto {
    @ApiProperty({
        description: 'Collection of hourly production metrics',
        type: [HourlyProductionDto],
    })
    hourlyProductionData!: HourlyProductionDto[];

    @ApiProperty({
        description: 'Defect counts by type over time',
        type: [Object],
    })
    defectTimelineData!: Record<string, number>[];

    @ApiProperty({
        description: 'Aggregate defect counts by type',
        type: [DefectTypesDto],
    })
    defectTypes!: DefectTypesDto[];

    @ApiProperty({ description: 'Summary of good vs defective parts' })
    partsQualityData!: PartsQualityData;

    @ApiProperty({
        description: 'Overall Equipment Effectiveness metrics and trends',
    })
    oeeData!: OeeDataDto;

    @ApiProperty({
        description: 'Mean Time Between Failures (MTBF) in hours and minutes',
    })
    mtbf!: TimeValueDto;

    @ApiProperty({
        description: 'Mean Time To Repair (MTTR) in hours and minutes',
    })
    mttr!: TimeValueDto;

    @ApiProperty({ description: 'Overall uptime percentage' })
    uptime!: number;
}
