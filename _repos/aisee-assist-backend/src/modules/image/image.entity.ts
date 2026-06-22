import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    OneToOne,
    PrimaryGeneratedColumn,
    Unique,
} from 'typeorm';
import { ComponentEntity } from '../component/component.entity';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { ApiProperty } from '@nestjs/swagger';

@Entity('image')
@Unique(['componentId', 'captureId'])
export class ImageEntity {
    @ApiProperty({
        description: 'Unique identifier of the image',
        example: 1,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'Name of the image file',
        example: 'image_1.jpg',
    })
    @Column()
    filename!: string;

    @ApiProperty({
        description: 'ID of the component this image belongs to',
        example: '12345',
    })
    @Column()
    componentId!: string;

    @ApiProperty({
        description: 'Unique identifier for this capture',
        example: 'capture_123',
    })
    @Column()
    captureId!: string;

    @ApiProperty({
        description: 'Date when the image was captured',
        example: '2025-01-21T10:04:36.000Z',
    })
    @Column({ type: 'datetime' })
    captureDate!: Date;

    @ApiProperty({
        description: 'Path to the image file on the server',
        example: '/path/to/images/image_1.jpg',
        required: false,
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    filepath?: string;

    @ApiProperty({
        description: 'Upload status of the image',
        enum: ['uploading', 'ready', 'error'],
        example: 'ready',
    })
    @Column({
        type: 'enum',
        enum: ['uploading', 'ready', 'error'],
        default: 'ready',
    })
    status!: 'uploading' | 'ready' | 'error';

    @ApiProperty({
        description: 'Where the image is stored',
        enum: ['local', 'azure'],
        example: 'local',
    })
    @Column({
        type: 'enum',
        enum: ['local', 'azure'],
        default: 'local',
    })
    storageLocation!: 'local' | 'azure';

    @ApiProperty({
        description: 'Azure Blob Storage path when using Azure storage',
        example: 'mycontainer/componentId/captureId.png',
        required: false,
    })
    @Column({ type: 'varchar', length: 1024, nullable: true })
    azureBlobPath?: string;

    @ApiProperty({
        description: 'Camera ID that captured this image',
        example: '1',
        required: false,
    })
    @Column({ type: 'varchar', length: 50, nullable: true })
    cameraId?: string;

    @ApiProperty({
        description: 'Index/position of this image in the sequence',
        example: 5,
        required: false,
    })
    @Column({ type: 'int', nullable: true })
    imageIndex?: number;

    @ApiProperty({
        description: 'Whether the image has been uploaded to the cloud',
        example: true,
    })
    @Column({ type: 'boolean', default: true })
    uploaded!: boolean;

    @ApiProperty({
        description: 'Timestamp when the image record was created',
        example: '2025-01-21T08:04:41.000Z',
    })
    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'The component this image belongs to',
        type: () => ComponentEntity,
    })
    @ManyToOne(() => ComponentEntity, component => component.images)
    @JoinColumn({ name: 'component_id' })
    component!: ComponentEntity;

    @ApiProperty({
        description: 'Results of image analysis',
        type: () => [ImageResultEntity],
    })
    @OneToMany(() => ImageResultEntity, imageResult => imageResult.image)
    imageResults!: ImageResultEntity[];

    @ApiProperty({
        description: 'Manual image result',
        type: () => ImageResultEntity,
    })
    @OneToOne(() => ImageResultEntity, imageResult => imageResult.image)
    @JoinColumn({ name: 'id', referencedColumnName: 'imageId' })
    manualImageResult!: ImageResultEntity | null;

    @ApiProperty({
        description: 'Predicted image result',
        type: () => ImageResultEntity,
    })
    @OneToOne(() => ImageResultEntity, imageResult => imageResult.image)
    @JoinColumn({ name: 'id', referencedColumnName: 'imageId' })
    predictedImageResult!: ImageResultEntity | null;
}
