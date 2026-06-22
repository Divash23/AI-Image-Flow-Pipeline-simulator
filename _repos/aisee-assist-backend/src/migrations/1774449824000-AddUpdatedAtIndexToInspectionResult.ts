import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUpdatedAtIndexToInspectionResult1774449824000
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `CREATE INDEX idx_inspection_result_updated_at ON inspection_result (updated_at)`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DROP INDEX idx_inspection_result_updated_at ON inspection_result`,
        );
    }
}
