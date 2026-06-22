import { MigrationInterface, QueryRunner } from 'typeorm';

export class ChangeDefaultTotalImages1738664737581
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE inspection_result MODIFY COLUMN total_images int DEFAULT 48`,
        );
        // Update existing records that have the old default value
        await queryRunner.query(
            `UPDATE inspection_result SET total_images = 48 WHERE total_images = 35`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE inspection_result MODIFY COLUMN total_images int DEFAULT 35`,
        );
        // Revert existing records back to the old default value
        await queryRunner.query(
            `UPDATE inspection_result SET total_images = 35 WHERE total_images = 48`,
        );
    }
}
