import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddThresholdMetadataToImageResultLabel1770124327594
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if columns already exist
        const table = await queryRunner.getTable('image_result_label');

        if (table && !table.findColumnByName('threshold_used')) {
            await queryRunner.query(`
                ALTER TABLE image_result_label
                ADD COLUMN threshold_used FLOAT NULL
                COMMENT 'The threshold value used when processing this label (0.0-1.0)'
            `);
        }

        if (table && !table.findColumnByName('threshold_source')) {
            await queryRunner.query(`
                ALTER TABLE image_result_label
                ADD COLUMN threshold_source VARCHAR(50) NULL
                COMMENT 'Source of the threshold: capture_id, eval_profile_label, admin_override, eval_profile_default, env_default'
            `);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('image_result_label');

        if (table?.findColumnByName('threshold_used')) {
            await queryRunner.query(`
                ALTER TABLE image_result_label
                DROP COLUMN threshold_used
            `);
        }

        if (table?.findColumnByName('threshold_source')) {
            await queryRunner.query(`
                ALTER TABLE image_result_label
                DROP COLUMN threshold_source
            `);
        }
    }
}
