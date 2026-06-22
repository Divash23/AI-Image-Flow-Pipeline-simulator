import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddComponentTypeColumn1738669931804 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE component ADD COLUMN component_type varchar(255) DEFAULT NULL`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE component DROP COLUMN component_type`,
        );
    }
}
