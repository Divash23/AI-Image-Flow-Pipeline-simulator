import {
    MigrationInterface,
    QueryRunner,
    Table,
    TableForeignKey,
    TableIndex,
} from 'typeorm';

export class CreateImageResultTable1736245285042 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(
            new Table({
                name: 'image_result',
                columns: [
                    {
                        name: 'id',
                        type: 'int',
                        isPrimary: true,
                        isGenerated: true,
                        generationStrategy: 'increment',
                    },
                    {
                        name: 'inspection_result_id',
                        type: 'int',
                    },
                    {
                        name: 'image_id',
                        type: 'int',
                    },
                    {
                        name: 'result_json',
                        type: 'json',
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
                        name: 'result_code',
                        type: 'enum',
                        enum: ['0', '1', '2', '3', '99'],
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
            'image_result',
            new TableForeignKey({
                columnNames: ['image_id'],
                referencedColumnNames: ['id'],
                referencedTableName: 'image',
                onDelete: 'CASCADE',
            }),
        );

        await queryRunner.createForeignKey(
            'image_result',
            new TableForeignKey({
                columnNames: ['inspection_result_id'],
                referencedColumnNames: ['id'],
                referencedTableName: 'inspection_result',
                onDelete: 'CASCADE',
            }),
        );

        await queryRunner.createIndex(
            'image_result',
            new TableIndex({
                name: 'IDX_UNIQUE_POS',
                columnNames: ['image_id', 'inspection_result_id'],
                isUnique: true,
            }),
        );
    }

    // eslint-disable-next-line @typescript-eslint/no-empty-function
    async down(_: QueryRunner): Promise<void> {}
}
