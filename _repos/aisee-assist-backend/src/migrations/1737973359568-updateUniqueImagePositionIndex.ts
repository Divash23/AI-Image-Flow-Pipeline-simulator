import {
    MigrationInterface,
    QueryRunner,
    TableIndex,
    TableForeignKey,
} from 'typeorm';

export class UpdateUniqueImagePositionIndex1737973359568
    implements MigrationInterface
{
    private async dropForeignKeyByColumns(
        queryRunner: QueryRunner,
        table: string,
        columnNames: string[],
    ): Promise<void> {
        const foreignKeys = await queryRunner.query(
            `SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
             AND TABLE_NAME = ?
             AND COLUMN_NAME IN (?)
             AND REFERENCED_TABLE_NAME IS NOT NULL`,
            [table, columnNames],
        );

        for (const { CONSTRAINT_NAME } of foreignKeys) {
            await queryRunner.dropForeignKey(table, CONSTRAINT_NAME);
        }
    }

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign keys first
        await this.dropForeignKeyByColumns(queryRunner, 'image_result', [
            'image_id',
            'inspection_result_id',
        ]);

        // Drop the existing index
        await queryRunner.dropIndex('image_result', 'IDX_UNIQUE_POS');

        // Create new index including the type column
        await queryRunner.createIndex(
            'image_result',
            new TableIndex({
                name: 'IDX_UNIQUE_POS_TYPE',
                columnNames: ['image_id', 'inspection_result_id', 'type'],
                isUnique: true,
            }),
        );

        // Recreate foreign keys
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
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign keys first
        await this.dropForeignKeyByColumns(queryRunner, 'image_result', [
            'image_id',
            'inspection_result_id',
        ]);

        // Drop the new index
        await queryRunner.dropIndex('image_result', 'IDX_UNIQUE_POS_TYPE');

        // Recreate the original index
        await queryRunner.createIndex(
            'image_result',
            new TableIndex({
                name: 'IDX_UNIQUE_POS',
                columnNames: ['image_id', 'inspection_result_id'],
                isUnique: true,
            }),
        );

        // Recreate foreign keys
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
    }
}
