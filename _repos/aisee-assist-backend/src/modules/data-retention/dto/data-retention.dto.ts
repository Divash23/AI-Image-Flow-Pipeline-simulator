import { ApiProperty } from '@nestjs/swagger';
import { DataRetentionConfig } from '../data-retention.entity';

export class DataRetentionConfigResponse {
    @ApiProperty()
    config!: DataRetentionConfig;

    @ApiProperty({ description: 'Current total size of images in GB' })
    currentSizeGb!: number;

    @ApiProperty({ description: 'Available disk space in GB' })
    availableSpaceGb!: number;

    @ApiProperty({ description: 'Total volume size in GB' })
    volumeTotalGb!: number;

    @ApiProperty({
        description: 'Used volume space in GB (entire volume, not just images)',
    })
    volumeUsedGb!: number;

    @ApiProperty({
        description: 'Current number of stored inspections (components)',
    })
    currentInspectionsCount!: number;

    @ApiProperty({
        description:
            'Maximum number of inspections that can be stored (estimated)',
    })
    maxInspectionsCount!: number;
}
