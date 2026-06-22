import {
    MigrationInterface,
    QueryRunner,
    Table,
    TableForeignKey,
} from 'typeorm';

export class CreateImageResultLabelTable1737378436445
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(
            new Table({
                name: 'image_result_label',
                columns: [
                    {
                        name: 'id',
                        type: 'int',
                        isPrimary: true,
                        isGenerated: true,
                        generationStrategy: 'increment',
                    },
                    {
                        name: 'image_result_id',
                        type: 'int',
                    },
                    {
                        name: 'xy',
                        type: 'json',
                        isNullable: false,
                    },
                    {
                        name: 'label',
                        type: 'varchar',
                        length: '255',
                        isNullable: false,
                    },
                    {
                        name: 'confidence',
                        type: 'float',
                        isNullable: false,
                    },
                    {
                        name: 'created_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                    },
                ],
            }),
            true,
        );

        await queryRunner.createForeignKey(
            'image_result_label',
            new TableForeignKey({
                columnNames: ['image_result_id'],
                referencedColumnNames: ['id'],
                referencedTableName: 'image_result',
                onDelete: 'CASCADE',
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('image_result_label');
        if (table) {
            const foreignKey = table.foreignKeys.find(
                fk => fk.columnNames.indexOf('image_result_id') !== -1,
            );
            if (foreignKey) {
                await queryRunner.dropForeignKey(
                    'image_result_label',
                    foreignKey,
                );
            }
        }
        await queryRunner.dropTable('image_result_label');
    }
}
