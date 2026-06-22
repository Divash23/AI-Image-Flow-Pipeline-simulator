import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    CreateDateColumn,
} from 'typeorm';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { ApiProperty } from '@nestjs/swagger';

@Entity('image_result_label')
export class ImageResultLabelEntity {
    @ApiProperty({
        description: 'Unique identifier of the image result label',
        example: 20,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'ID of the image result this label belongs to',
        example: 6,
    })
    @Column({ name: 'image_result_id' })
    imageResultId!: number;

    @ApiProperty({
        description:
            'Coordinates of the label annotation [type, x, y, width, height]',
        example: [2, 0, 0, 3008, 4128],
        type: [Number],
    })
    @Column('json')
    xy!: number[];

    @ApiProperty({
        description: 'Type of defect or feature detected',
        example: 'Stain',
        enum: ['Scratch', 'Dent', 'Stain', 'Crack', 'Chip', 'Discoloration'],
    })
    @Column()
    label!: string;

    @ApiProperty({
        description: 'Confidence score of the detection (0-1)',
        example: 1,
        minimum: 0,
        maximum: 1,
    })
    @Column('float')
    confidence!: number;

    @ApiProperty({
        description:
            'ID of the original AI-predicted label this was cloned from',
        example: 15,
        required: false,
    })
    @Column({ nullable: true, name: 'original_label_id' })
    originalLabelId?: number;

    @ApiProperty({
        description:
            'The threshold value used when processing this label (0.0-1.0)',
        example: 0.7,
        required: false,
    })
    @Column({ type: 'float', nullable: true, name: 'threshold_used' })
    thresholdUsed?: number;

    @ApiProperty({
        description:
            'Source of the threshold: capture_id, eval_profile_label, admin_override, eval_profile_default, env_default',
        example: 'admin_override',
        required: false,
    })
    @Column({
        type: 'varchar',
        length: 50,
        nullable: true,
        name: 'threshold_source',
    })
    thresholdSource?: string;

    @ApiProperty({
        description: 'Optional free-text comment added by the annotator',
        example: 'Visible only under certain lighting conditions',
        required: false,
    })
    @Column({ type: 'text', nullable: true })
    comment?: string;

    @ManyToOne(() => ImageResultLabelEntity, { onDelete: 'SET NULL' })
    @JoinColumn({ name: 'original_label_id' })
    originalLabelRef?: ImageResultLabelEntity;

    @ApiProperty({
        description: 'Timestamp when the label was created',
        example: '2025-01-27T08:39:00.000Z',
    })
    @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

    @ApiProperty({
        description: 'The image result this label belongs to',
        type: () => ImageResultEntity,
    })
    @ManyToOne(() => ImageResultEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'image_result_id' })
    imageResult!: ImageResultEntity;
}
