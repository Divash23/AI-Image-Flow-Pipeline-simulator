import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddParametersColumn1770647904000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE inspection_result ADD COLUMN parameters JSON DEFAULT NULL`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE inspection_result DROP COLUMN parameters`,
        );
    }
}
