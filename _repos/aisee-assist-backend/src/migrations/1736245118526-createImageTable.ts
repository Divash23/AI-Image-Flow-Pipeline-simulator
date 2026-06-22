import {
    MigrationInterface,
    QueryRunner,
    Table,
    TableForeignKey,
} from 'typeorm';

export class CreateImageTable1736245118526 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(
            new Table({
                name: 'image',
                columns: [
                    {
                        name: 'id',
                        type: 'int',
                        isPrimary: true,
                        isGenerated: true,
                        generationStrategy: 'increment',
                    },
                    {
                        name: 'filename',
                        type: 'varchar',
                        length: '255',
                    },
                    {
                        name: 'component_id',
                        type: 'varchar',
                        length: '255',
                    },
                    {
                        name: 'capture_id',
                        type: 'varchar',
                        length: '255',
                    },
                    {
                        name: 'capture_date',
                        type: 'datetime',
                    },
                    {
                        name: 'filepath',
                        type: 'varchar',
                        length: '255',
                    },
                    {
                        name: 'created_at',
                        type: 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                    },
                ],
            }),
        );

        await queryRunner.createForeignKey(
            'image',
            new TableForeignKey({
                columnNames: ['component_id'],
                referencedColumnNames: ['id'],
                referencedTableName: 'component',
                onDelete: 'CASCADE',
            }),
        );
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable('image');
    }
}
