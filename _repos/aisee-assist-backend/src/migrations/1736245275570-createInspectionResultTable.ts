import {
    MigrationInterface,
    QueryRunner,
    Table,
    TableForeignKey,
} from 'typeorm';

export class CreateInspectionResultTable1736245275570
    implements MigrationInterface
{
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(
            new Table({
                name: 'inspection_result',
                columns: [
                    {
                        name: 'id',
                        type: 'int',
                        isPrimary: true,
                        isGenerated: true,
                        generationStrategy: 'increment',
                    },
                    {
                        name: 'component_id',
                        type: 'varchar',
                        length: '255',
                        isUnique: true,
                    },
                    {
                        name: 'result_code',
                        type: 'enum',
                        enum: ['0', '1', '2', '3', '99'],
                    },
                    {
                        name: 'processed_images',
                        type: 'int',
                        default: 0,
                    },
                    {
                        name: 'total_images',
                        type: 'int',
                        default: 35,
                    },
                    {
                        name: 'inspection_completed',
                        type: 'boolean',
                        default: false,
                    },
                    {
                        name: 'created_at',
                        type: 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                    },
                    {
                        name: 'updated_at',
                        type: 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                        onUpdate: 'CURRENT_TIMESTAMP',
                    },
                ],
            }),
        );

        await queryRunner.createForeignKey(
            'inspection_result',
            new TableForeignKey({
                columnNames: ['component_id'],
                referencedColumnNames: ['id'],
                referencedTableName: 'component',
                onDelete: 'CASCADE',
            }),
        );
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable('inspection_results');
    }
}
