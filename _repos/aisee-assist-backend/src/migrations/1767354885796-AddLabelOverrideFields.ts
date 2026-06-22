import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddLabelOverrideFields1767354885796 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('image_result_label');
        if (!table) {
            return;
        }

        // Only add columns if they don't exist (idempotent migration)
        if (!table.findColumnByName('override_status')) {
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

        if (!table.findColumnByName('original_label')) {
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

        if (!table.findColumnByName('manual_label')) {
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

        if (!table.findColumnByName('override_timestamp')) {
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

    public async down(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('image_result_label');
        if (!table) {
            return;
        }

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
    }
}
