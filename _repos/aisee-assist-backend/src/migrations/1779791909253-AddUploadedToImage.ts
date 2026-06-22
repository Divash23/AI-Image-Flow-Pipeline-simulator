import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUploadedToImage1779791909253 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE image
            ADD COLUMN uploaded TINYINT(1) NOT NULL DEFAULT 1
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE image
            DROP COLUMN uploaded
        `);
    }
}
