import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    OneToMany,
    OneToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ImageResultEntity } from './image-result.entity';
import { ComponentEntity } from '../component/component.entity';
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
        description: 'Result code of the inspection',
        enum: [0, 1, 2, 3, 99],
        example: 2,
    })
    @Column({
        type: 'enum',
        enum: [0, 1, 2, 3, 99],
    })
    resultCode!: number;

    @ApiProperty({
        description: 'Number of images that have been processed',
        example: 3,
        minimum: 0,
    })
    @Column({ default: 0 })
    processedImages!: number;

    @ApiProperty({
        description: 'Total number of images to be processed',
        example: 35,
        minimum: 0,
    })
    @Column({ default: 35 })
    totalImages!: number;

    @ApiProperty({
        description: 'Whether the inspection is completed',
        example: false,
    })
    @Column({ default: false })
    inspectionCompleted!: boolean;

    @ApiProperty({
        description: 'Component parameters for this inspection',
        example: {
            product_type: 'Product A',
            subtype: 5,
            batch_number: 'ABC123',
        },

        required: false,
    })
    @Column({ type: 'json', nullable: true })
    parameters?: Record<string, any>;

    @ApiProperty({
        description: 'Recipe name used for this inspection',
        example: 'Standard Inspection Recipe',
        required: false,
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    recipeName?: string;

    @ApiProperty({
        description: 'Recipe ID used for this inspection',
        example: 'recipe_001',
        required: false,
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    recipeId?: string;

    @ApiProperty({
        description: 'Sequence name used for camera acquisition',
        example: 'sequence_5cam_standard',
        required: false,
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    sequenceName?: string;

    @ApiProperty({
        description: 'Timestamp when the inspection result was created',
        example: '2025-01-21T08:04:41.000Z',
    })
    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the inspection result was last updated',
        example: '2025-01-27T07:08:00.000Z',
    })
    @UpdateDateColumn()
    updatedAt!: Date;

    @ApiProperty({
        description: 'All image results associated with this inspection',
        type: () => [ImageResultEntity],
    })
    @OneToMany(
        () => ImageResultEntity,
        imageResult => imageResult.inspectionResult,
    )
    imageResults!: ImageResultEntity[];

    @ApiProperty({
        description: 'Manual image results associated with this inspection',
        type: () => [ImageResultEntity],
    })
    @OneToMany(
        () => ImageResultEntity,
        imageResult => imageResult.inspectionResult,
    )
    manualImageResults!: ImageResultEntity[];

    @ApiProperty({
        description: 'Predicted image results from AI model',
        type: () => [ImageResultEntity],
    })
    @OneToMany(
        () => ImageResultEntity,
        imageResult => imageResult.inspectionResult,
    )
    predictedImageResults!: ImageResultEntity[];

    @ApiProperty({
        description: 'The component this inspection belongs to',
        type: () => ComponentEntity,
    })
    @OneToOne(() => ComponentEntity, component => component.inspectionResult)
    @JoinColumn({ name: 'component_id' })
    component!: ComponentEntity;
}
