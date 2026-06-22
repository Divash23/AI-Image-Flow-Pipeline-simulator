import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { ProductionSessionEntity } from './production-session.entity';

@Entity('production_downtime')
export class ProductionDowntimeEntity {
    @ApiProperty({
        description: 'Unique identifier of the downtime event',
        example: 1,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'ID of the production session this downtime belongs to',
        example: 1,
    })
    @Column()
    productionSessionId!: number;

    @ApiProperty({
        description: 'Start time of the downtime event',
        example: '2025-03-18T10:30:00.000Z',
    })
    @Column({ type: 'datetime' })
    startTime!: Date;

    @ApiProperty({
        description: 'End time of the downtime event',
        example: '2025-03-18T11:00:00.000Z',
    })
    @Column({ type: 'datetime', nullable: true })
    endTime?: Date;

    @ApiProperty({
        description: 'Code identifying the reason for downtime',
        example: 'MAINTENANCE',
    })
    @Column({ nullable: true })
    reasonCode?: string;

    @ApiProperty({
        description: 'Description of the downtime event',
        example: 'Scheduled preventive maintenance',
    })
    @Column({ type: 'text', nullable: true })
    reasonDescription?: string;

    @ApiProperty({
        description: 'Whether this downtime was planned in advance',
        example: true,
    })
    @Column({ default: false })
    isPlanned!: boolean;

    @ApiProperty({
        description: 'Timestamp when the downtime record was created',
        example: '2025-03-18T10:30:05.000Z',
    })
    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the downtime record was last updated',
        example: '2025-03-18T11:05:10.000Z',
    })
    @UpdateDateColumn()
    updatedAt!: Date;

    @ApiProperty({
        description: 'The production session this downtime belongs to',
        type: () => ProductionSessionEntity,
    })
    @ManyToOne(() => ProductionSessionEntity, session => session.downtimeEvents)
    @JoinColumn({ name: 'production_session_id' })
    productionSession!: ProductionSessionEntity;
}
