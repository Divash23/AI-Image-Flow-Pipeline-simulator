import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class RemoveDataRetentionConfigTable1744630502442
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Drop the data_retention_config table
        await queryRunner.dropTable('data_retention_config', true);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Recreate the data_retention_config table if we need to rollback
        await queryRunner.createTable(
            new Table({
                name: 'data_retention_config',
                columns: [
                    {
                        name: 'id',
                        type: 'int',
                        isPrimary: true,
                        isGenerated: true,
                        generationStrategy: 'increment',
                    },
                    {
                        name: 'retention_days',
                        type: 'int',
                        default: 30,
                    },
                    {
                        name: 'max_storage_size_gb',
                        type: 'int',
                        default: 100,
                    },
                    {
                        name: 'auto_cleanup',
                        type: 'boolean',
                        default: true,
                    },
                    {
                        name: 'created_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                    },
                    {
                        name: 'updated_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                        onUpdate: 'CURRENT_TIMESTAMP',
                    },
                ],
            }),
            true,
        );
    }
}
