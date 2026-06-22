import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity('oee_daily_summary')
export class OeeDailySummaryEntity {
    @ApiProperty({
        description: 'Unique identifier of the OEE daily summary',
        example: 1,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'Date of the OEE summary',
        example: '2025-03-18',
    })
    @Column({ type: 'date', unique: true })
    date!: Date;

    @ApiProperty({
        description: 'Availability percentage (0-100)',
        example: 95.5,
    })
    @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
    availability?: number;

    @ApiProperty({
        description: 'Performance percentage (0-100)',
        example: 87.2,
    })
    @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
    performance?: number;

    @ApiProperty({
        description: 'Quality percentage (0-100)',
        example: 98.6,
    })
    @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
    quality?: number;

    @ApiProperty({
        description: 'Overall OEE percentage (0-100)',
        example: 82.3,
    })
    @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
    oee?: number;

    @ApiProperty({
        description: 'Total number of components processed',
        example: 245,
    })
    @Column({ nullable: true })
    totalComponents?: number;

    @ApiProperty({
        description: 'Number of good components (passed inspection)',
        example: 241,
    })
    @Column({ nullable: true })
    okComponents?: number;

    @ApiProperty({
        description: 'Number of defective components (failed inspection)',
        example: 4,
    })
    @Column({ nullable: true })
    nokComponents?: number;

    @ApiProperty({
        description: 'Total downtime in minutes',
        example: 22,
    })
    @Column({ nullable: true })
    totalDowntimeMinutes?: number;

    @ApiProperty({
        description: 'Actual production time in minutes',
        example: 458,
    })
    @Column({ nullable: true })
    actualProductionMinutes?: number;

    @ApiProperty({
        description: 'Theoretical production time in minutes',
        example: 480,
    })
    @Column({ nullable: true })
    theoreticalProductionMinutes?: number;

    @ApiProperty({
        description: 'Timestamp when the summary record was created',
        example: '2025-03-18T23:59:00.000Z',
    })
    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the summary record was last updated',
        example: '2025-03-19T00:15:00.000Z',
    })
    @UpdateDateColumn()
    updatedAt!: Date;
}
