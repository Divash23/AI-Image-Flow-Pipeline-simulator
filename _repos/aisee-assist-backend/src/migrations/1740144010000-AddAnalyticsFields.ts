import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAnalyticsFields1740144010000 implements MigrationInterface {
    name = 'AddAnalyticsFields1740144010000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add recipe/sequence fields to inspection_result table
        await queryRunner.query(`
            ALTER TABLE \`inspection_result\`
            ADD COLUMN \`recipe_name\` VARCHAR(255) NULL,
            ADD COLUMN \`recipe_id\` VARCHAR(255) NULL,
            ADD COLUMN \`sequence_name\` VARCHAR(255) NULL
        `);

        // Add indexes for Grafana queries
        await queryRunner.query(`
            CREATE INDEX \`IDX_inspection_result_recipe_name\`
            ON \`inspection_result\` (\`recipe_name\`)
        `);

        await queryRunner.query(`
            CREATE INDEX \`IDX_inspection_result_sequence_name\`
            ON \`inspection_result\` (\`sequence_name\`)
        `);

        // Add camera and image index fields to image table
        await queryRunner.query(`
            ALTER TABLE \`image\`
            ADD COLUMN \`camera_id\` VARCHAR(50) NULL,
            ADD COLUMN \`image_index\` INT NULL
        `);

        await queryRunner.query(`
            CREATE INDEX \`IDX_image_camera_id\`
            ON \`image\` (\`camera_id\`)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`
            DROP INDEX \`IDX_image_camera_id\` ON \`image\`
        `);

        await queryRunner.query(`
            DROP INDEX \`IDX_inspection_result_sequence_name\` ON \`inspection_result\`
        `);

        await queryRunner.query(`
            DROP INDEX \`IDX_inspection_result_recipe_name\` ON \`inspection_result\`
        `);

        // Drop columns from image
        await queryRunner.query(`
            ALTER TABLE \`image\`
            DROP COLUMN \`image_index\`,
            DROP COLUMN \`camera_id\`
        `);

        // Drop columns from inspection_result
        await queryRunner.query(`
            ALTER TABLE \`inspection_result\`
            DROP COLUMN \`sequence_name\`,
            DROP COLUMN \`recipe_id\`,
            DROP COLUMN \`recipe_name\`
        `);
    }
}
