import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { ComponentEntity } from '../../component/component.entity';
import { ProductionDowntimeEntity } from './production-downtime.entity';

@Entity('production_session')
export class ProductionSessionEntity {
    @ApiProperty({
        description: 'Unique identifier of the production session',
        example: 1,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'Start time of the production session',
        example: '2025-03-18T08:00:00.000Z',
    })
    @Column({ type: 'datetime' })
    startTime!: Date;

    @ApiProperty({
        description: 'End time of the production session',
        example: '2025-03-18T16:00:00.000Z',
    })
    @Column({ type: 'datetime', nullable: true })
    endTime?: Date;

    @ApiProperty({
        description: 'Whether the production session is currently active',
        example: true,
    })
    @Column({ default: true })
    isActive!: boolean;

    @ApiProperty({
        description: 'Planned duration in minutes for this production session',
        example: 480,
    })
    @Column()
    plannedDurationMinutes!: number;

    @ApiProperty({
        description:
            'Identifier for the production shift (e.g., "Morning", "Afternoon")',
        example: 'Morning',
    })
    @Column({ nullable: true })
    shiftIdentifier?: string;

    @ApiProperty({
        description: 'Timestamp when the session record was created',
        example: '2025-03-18T08:00:00.000Z',
    })
    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the session record was last updated',
        example: '2025-03-18T16:05:00.000Z',
    })
    @UpdateDateColumn()
    updatedAt!: Date;

    @ApiProperty({
        description: 'Components processed in this production session',
        type: () => [ComponentEntity],
    })
    @OneToMany(() => ComponentEntity, component => component.productionSession)
    components!: ComponentEntity[];

    @ApiProperty({
        description: 'Downtime events during this production session',
        type: () => [ProductionDowntimeEntity],
    })
    @OneToMany(
        () => ProductionDowntimeEntity,
        downtime => downtime.productionSession,
    )
    downtimeEvents!: ProductionDowntimeEntity[];
}
