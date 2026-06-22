import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCommentToImageResultLabel1777459200000
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE image_result_label
            ADD COLUMN comment TEXT NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE image_result_label
            DROP COLUMN comment
        `);
    }
}
