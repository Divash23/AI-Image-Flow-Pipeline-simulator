import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { InspectionResultEntity } from './inspection-result.entity';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { ImageEntity } from '../image/image.entity';
import { ApiProperty } from '@nestjs/swagger';

@Entity('image_result')
export class ImageResultEntity {
    @ApiProperty({
        description: 'Unique identifier of the image result',
        example: 1,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'ID of the inspection result this image result belongs to',
        example: 1,
    })
    @Column()
    inspectionResultId!: number;

    @ApiProperty({
        description: 'ID of the image being analyzed',
        example: 1,
    })
    @Column()
    imageId!: number;

    @ApiProperty({
        description: 'Date when the image was captured',
        example: '2025-01-21T10:04:36.000Z',
    })
    @Column({ type: 'datetime' })
    captureDate!: Date;

    @ApiProperty({
        description: 'Type of the image result',
        enum: ['predicted', 'manual'],
        example: 'predicted',
    })
    @Column({
        type: 'enum',
        enum: ['predicted', 'manual'],
        default: 'predicted',
    })
    type!: 'predicted' | 'manual';

    @ApiProperty({
        description: 'JSON containing detailed result data',
        example: {
            defects: ['connector'],
            confidence: 0.95,
            predictions: [
                {
                    class: 'connector',
                    confidence: 0.95,
                    bbox: [100, 100, 200, 200],
                },
            ],
        },
    })
    @Column({ type: 'json' })
    resultJson!: Record<string, unknown>;

    @ApiProperty({
        description: 'Result code of the image analysis',
        enum: [0, 1, 2, 3, 99],
        example: 2,
    })
    @Column({
        type: 'enum',
        enum: [0, 1, 2, 3, 99],
    })
    resultCode!: number;

    @ApiProperty({
        description: 'Timestamp when the image result was created',
        example: '2025-01-21T08:04:41.000Z',
    })
    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'The inspection result this image result belongs to',
        type: () => InspectionResultEntity,
    })
    @ManyToOne(
        () => InspectionResultEntity,
        inspectionResult => inspectionResult.imageResults,
    )
    @JoinColumn({ name: 'inspection_result_id' })
    inspectionResult!: InspectionResultEntity;

    @ApiProperty({
        description: 'Labels and annotations for this image result',
        type: () => [ImageResultLabelEntity],
    })
    @OneToMany(
        () => ImageResultLabelEntity,
        imageResultLabel => imageResultLabel.imageResult,
    )
    imageResultLabels!: ImageResultLabelEntity[];

    @ApiProperty({
        description: 'The image being analyzed',
        type: () => ImageEntity,
    })
    @ManyToOne(() => ImageEntity, image => image.imageResults)
    @JoinColumn({ name: 'image_id' })
    image!: ImageEntity;
}
