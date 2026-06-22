import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity('azure_storage_config')
export class AzureStorageConfigEntity {
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'Azure Storage account name',
        example: 'mystorageaccount',
        required: false,
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    accountName?: string;

    // Stored encrypted at application level
    @Column({ type: 'text', nullable: true })
    accountKey?: string;

    @ApiProperty({
        description: 'Azure Blob Storage container name',
        example: 'aisee-images',
        required: false,
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    containerName?: string;

    @ApiProperty({
        description:
            'Whether Azure storage is enabled (true = azure mode, false = local mode)',
        example: false,
    })
    @Column({ type: 'boolean', default: false })
    isEnabled!: boolean;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}
