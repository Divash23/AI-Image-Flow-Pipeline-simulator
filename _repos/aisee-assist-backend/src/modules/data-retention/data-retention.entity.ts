import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity('data_retention_config')
export class DataRetentionConfig {
    @ApiProperty({
        description: 'Unique identifier of the data retention configuration',
        example: 1,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'Number of days to retain data',
        example: 30,
        minimum: 1,
    })
    @Column({ type: 'int', default: 30, name: 'retention_days' })
    retentionDays!: number;

    @ApiProperty({
        description: 'Maximum storage size in gigabytes',
        example: 100,
        minimum: 1,
    })
    @Column({ type: 'int', default: 100, name: 'max_storage_size_gb' })
    maxStorageSizeGb!: number;

    @ApiProperty({
        description: 'Whether automatic cleanup is enabled',
        example: true,
    })
    @Column({ type: 'boolean', default: true, name: 'auto_cleanup' })
    autoCleanup!: boolean;

    @ApiProperty({
        description: 'Timestamp when the configuration was created',
        example: '2025-02-07T09:02:45.000Z',
    })
    @Column({
        type: 'timestamp',
        default: () => 'CURRENT_TIMESTAMP',
        name: 'created_at',
    })
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the configuration was last updated',
        example: '2025-02-07T09:02:45.000Z',
    })
    @Column({
        type: 'timestamp',
        default: () => 'CURRENT_TIMESTAMP',
        onUpdate: 'CURRENT_TIMESTAMP',
        name: 'updated_at',
    })
    updatedAt!: Date;
}
