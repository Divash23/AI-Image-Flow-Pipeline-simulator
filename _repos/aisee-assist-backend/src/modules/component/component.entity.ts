import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    OneToOne,
    PrimaryColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ImageEntity } from '../image/image.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ApiProperty } from '@nestjs/swagger';
import { ProductionSessionEntity } from '../oee/entities/production-session.entity';

@Entity('component')
export class ComponentEntity {
    @ApiProperty({
        description: 'Unique identifier of the component',
        example: '12345',
    })
    @PrimaryColumn()
    id!: string;

    @ApiProperty({
        description:
            'Timestamp of when the component was manufactured/processed',
        example: '2025-01-21T10:04:36.000Z',
    })
    @Column({ type: 'datetime' })
    timestamp!: Date;

    @ApiProperty({
        description: 'A type this component can be classified as',
        example: 'componentType',
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    componentType?: string;

    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the component record was last updated',
        example: '2025-01-27T07:08:00.000Z',
    })
    @UpdateDateColumn()
    updatedAt!: Date;

    @ApiProperty({
        description: 'Images captured for this component',
        type: () => [ImageEntity],
    })
    @OneToMany(() => ImageEntity, image => image.component)
    images!: ImageEntity[];

    @ApiProperty({
        description: 'Inspection result for this component',
        type: () => InspectionResultEntity,
    })
    @OneToOne(() => InspectionResultEntity, result => result.component)
    inspectionResult!: InspectionResultEntity;

    // OEE fields
    @ApiProperty({
        description: 'ID of the production session this component belongs to',
        example: 1,
    })
    @Column({ nullable: true })
    productionSessionId?: number;

    @ApiProperty({
        description: 'Start time of the component production cycle',
        example: '2025-03-18T09:45:10.000Z',
    })
    @Column({ type: 'datetime', nullable: true })
    cycleStartTime?: Date;

    @ApiProperty({
        description: 'End time of the component production cycle',
        example: '2025-03-18T09:46:05.000Z',
    })
    @Column({ type: 'datetime', nullable: true })
    cycleEndTime?: Date;

    @ApiProperty({
        description:
            'Theoretical cycle time in seconds for this component type',
        example: 30,
    })
    @Column({ nullable: true })
    theoreticalCycleTimeSeconds?: number;

    @ApiProperty({
        description: 'The production session this component belongs to',
        type: () => ProductionSessionEntity,
    })
    @ManyToOne(() => ProductionSessionEntity, session => session.components)
    @JoinColumn({ name: 'production_session_id' })
    productionSession?: ProductionSessionEntity;

    @ApiProperty({
        description:
            'Expected total number of images for this component (derived from the active sequence).',
        example: 30,
    })
    @Column({ name: 'expected_total_images', type: 'int', default: 1 })
    expectedTotalImages!: number;
}
