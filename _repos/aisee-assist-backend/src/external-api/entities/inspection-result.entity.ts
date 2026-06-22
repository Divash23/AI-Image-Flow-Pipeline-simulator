import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity('inspection_result')
export class InspectionResultEntity {
    @ApiProperty({
        description: 'Unique identifier of the inspection result',
        example: 1,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'ID of the component being inspected',
        example: '12345',
    })
    @Column({ unique: true })
    componentId!: string;

    @ApiProperty({
        description:
            'Result code of the inspection (0: OK, 1: NOK, 2: Warning, 3: Error, 99: Unknown)',
        enum: [0, 1, 2, 3, 99],
        example: 0,
    })
    @Column({
        type: 'enum',
        enum: [0, 1, 2, 3, 99],
    })
    resultCode!: number;

    @ApiProperty({
        description: 'Number of images that have been processed',
        example: 24,
        minimum: 0,
    })
    @Column({ default: 0 })
    processedImages!: number;

    @ApiProperty({
        description: 'Total number of images expected for this inspection',
        example: 48,
        minimum: 1,
    })
    @Column({ default: 48 })
    totalImages!: number;

    @ApiProperty({
        description: 'Whether the inspection process is completed',
        example: false,
    })
    @Column({ default: false })
    inspectionCompleted!: boolean;

    @ApiProperty({
        description: 'Timestamp when the inspection result was created',
        example: '2025-02-07T09:02:45.000Z',
    })
    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the inspection result was last updated',
        example: '2025-02-07T09:02:45.000Z',
    })
    @UpdateDateColumn()
    updatedAt!: Date;
}
