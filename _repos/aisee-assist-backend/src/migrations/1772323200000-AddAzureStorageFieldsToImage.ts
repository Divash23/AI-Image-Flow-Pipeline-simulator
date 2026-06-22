import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAzureStorageFieldsToImage1772323200000
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Make filepath nullable (Azure images have no local path)
        await queryRunner.query(
            `ALTER TABLE \`image\` MODIFY COLUMN \`filepath\` VARCHAR(255) NULL`,
        );

        // Add status column
        await queryRunner.query(
            `ALTER TABLE \`image\` ADD COLUMN \`status\` ENUM('uploading', 'ready', 'error') NOT NULL DEFAULT 'ready'`,
        );

        // Add storage_location column
        await queryRunner.query(
            `ALTER TABLE \`image\` ADD COLUMN \`storage_location\` ENUM('local', 'azure') NOT NULL DEFAULT 'local'`,
        );

        // Add azure_blob_path column
        await queryRunner.query(
            `ALTER TABLE \`image\` ADD COLUMN \`azure_blob_path\` VARCHAR(1024) NULL`,
        );

        // Add unique constraint on (component_id, capture_id) to prevent duplicates on re-delivery
        await queryRunner.query(
            `ALTER TABLE \`image\` ADD CONSTRAINT \`UQ_image_component_capture\` UNIQUE (\`component_id\`, \`capture_id\`)`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE \`image\` DROP INDEX \`UQ_image_component_capture\``,
        );
        await queryRunner.query(
            `ALTER TABLE \`image\` DROP COLUMN \`azure_blob_path\``,
        );
        await queryRunner.query(
            `ALTER TABLE \`image\` DROP COLUMN \`storage_location\``,
        );
        await queryRunner.query(`ALTER TABLE \`image\` DROP COLUMN \`status\``);
        await queryRunner.query(
            `ALTER TABLE \`image\` MODIFY COLUMN \`filepath\` VARCHAR(255) NOT NULL`,
        );
    }
}
