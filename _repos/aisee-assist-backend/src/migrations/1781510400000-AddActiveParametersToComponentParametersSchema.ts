import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddActiveParametersToComponentParametersSchema1781510400000
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE component_parameters_schema ADD COLUMN active_parameters JSON DEFAULT NULL`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE component_parameters_schema DROP COLUMN active_parameters`,
        );
    }
}
