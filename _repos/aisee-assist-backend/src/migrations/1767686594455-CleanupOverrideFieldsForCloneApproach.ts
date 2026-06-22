import {
    MigrationInterface,
    QueryRunner,
    TableColumn,
    TableForeignKey,
    TableIndex,
} from 'typeorm';

/**
 * Consolidated cleanup migration for clone-based defect reclassification.
 *
 * This migration:
 * 1. REMOVES the old in-place override fields:
 *    - override_status, original_label, manual_label, override_timestamp
 *    - reclassified_at, reclassification_status (if they exist in DB)
 * 2. ADDS the new original_label_id column with FK and index for the clone-based approach
 *
 * All operations check for existence before executing (idempotent).
 */
export class CleanupOverrideFieldsForCloneApproach1767686594455
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('image_result_label');
        if (!table) {
            return;
        }

        // STEP 1: Remove old override columns if they exist
        // These columns are from the old in-place modification approach
        if (table.findColumnByName('override_timestamp')) {
            await queryRunner.dropColumn(
                'image_result_label',
                'override_timestamp',
            );
        }

        if (table.findColumnByName('manual_label')) {
            await queryRunner.dropColumn('image_result_label', 'manual_label');
        }

        if (table.findColumnByName('original_label')) {
            await queryRunner.dropColumn(
                'image_result_label',
                'original_label',
            );
        }

        if (table.findColumnByName('override_status')) {
            await queryRunner.dropColumn(
                'image_result_label',
                'override_status',
            );
        }

        // Also remove these columns if they exist in DB (may have been added manually)
        if (table.findColumnByName('reclassified_at')) {
            await queryRunner.dropColumn(
                'image_result_label',
                'reclassified_at',
            );
        }

        if (table.findColumnByName('reclassification_status')) {
            await queryRunner.dropColumn(
                'image_result_label',
                'reclassification_status',
            );
        }

        // STEP 2: Add new original_label_id column if it doesn't exist
        // Re-fetch table to get updated state after drops
        const updatedTable = await queryRunner.getTable('image_result_label');
        if (!updatedTable) {
            return;
        }

        if (!updatedTable.findColumnByName('original_label_id')) {
            // Add original_label_id column
            await queryRunner.addColumn(
                'image_result_label',
                new TableColumn({
                    name: 'original_label_id',
                    type: 'int',
                    isNullable: true,
                }),
            );

            // Add foreign key constraint (self-referencing)
            await queryRunner.createForeignKey(
                'image_result_label',
                new TableForeignKey({
                    columnNames: ['original_label_id'],
                    referencedTableName: 'image_result_label',
                    referencedColumnNames: ['id'],
                    onDelete: 'SET NULL',
                    name: 'FK_image_result_label_original_label',
                }),
            );

            // Add index for efficient lookups
            await queryRunner.createIndex(
                'image_result_label',
                new TableIndex({
                    name: 'IDX_image_result_label_original_label_id',
                    columnNames: ['original_label_id'],
                }),
            );
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('image_result_label');
        if (!table) {
            return;
        }

        // STEP 1: Remove new original_label_id column if it exists
        if (table.findColumnByName('original_label_id')) {
            // Drop index first
            const index = table.indices.find(
                idx => idx.name === 'IDX_image_result_label_original_label_id',
            );
            if (index) {
                await queryRunner.dropIndex(
                    'image_result_label',
                    'IDX_image_result_label_original_label_id',
                );
            }

            // Drop foreign key
            const foreignKey = table.foreignKeys.find(
                fk => fk.name === 'FK_image_result_label_original_label',
            );
            if (foreignKey) {
                await queryRunner.dropForeignKey(
                    'image_result_label',
                    'FK_image_result_label_original_label',
                );
            }

            // Drop column
            await queryRunner.dropColumn(
                'image_result_label',
                'original_label_id',
            );
        }

        // STEP 2: Re-add old override columns if they don't exist
        // Re-fetch table to get updated state after drops
        const updatedTable = await queryRunner.getTable('image_result_label');
        if (!updatedTable) {
            return;
        }

        if (!updatedTable.findColumnByName('override_status')) {
            await queryRunner.addColumn(
                'image_result_label',
                new TableColumn({
                    name: 'override_status',
                    type: 'enum',
                    enum: ['none', 'dismissed', 'reclassified'],
                    default: "'none'",
                }),
            );
        }

        if (!updatedTable.findColumnByName('original_label')) {
            await queryRunner.addColumn(
                'image_result_label',
                new TableColumn({
                    name: 'original_label',
                    type: 'varchar',
                    length: '255',
                    isNullable: true,
                }),
            );
        }

        if (!updatedTable.findColumnByName('manual_label')) {
            await queryRunner.addColumn(
                'image_result_label',
                new TableColumn({
                    name: 'manual_label',
                    type: 'varchar',
                    length: '255',
                    isNullable: true,
                }),
            );
        }

        if (!updatedTable.findColumnByName('override_timestamp')) {
            await queryRunner.addColumn(
                'image_result_label',
                new TableColumn({
                    name: 'override_timestamp',
                    type: 'datetime',
                    isNullable: true,
                }),
            );
        }
    }
}
