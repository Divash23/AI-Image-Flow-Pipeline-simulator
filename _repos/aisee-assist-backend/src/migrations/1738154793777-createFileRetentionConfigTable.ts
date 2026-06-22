import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateFileRetentionConfigTable1738154793777
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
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
                        isNullable: false,
                    },
                    {
                        name: 'max_storage_size_gb',
                        type: 'int',
                        default: 100,
                        isNullable: false,
                    },
                    {
                        name: 'auto_cleanup',
                        type: 'boolean',
                        default: true,
                        isNullable: false,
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
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable('data_retention_config');
    }
}
