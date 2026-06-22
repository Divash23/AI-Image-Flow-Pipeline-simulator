import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExpectedTotalImagesToComponent1777372800000
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE component
            ADD COLUMN expected_total_images INT NOT NULL DEFAULT 1
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE component
            DROP COLUMN expected_total_images
        `);
    }
}
