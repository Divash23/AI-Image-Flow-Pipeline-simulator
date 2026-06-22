import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOeeDailySummaryTable1742282071792
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE oee_daily_summary (
                id INT AUTO_INCREMENT PRIMARY KEY,
                date DATE NOT NULL,
                availability DECIMAL(5,2),
                performance DECIMAL(5,2),
                quality DECIMAL(5,2),
                oee DECIMAL(5,2),
                total_components INT,
                ok_components INT,
                nok_components INT,
                total_downtime_minutes INT,
                actual_production_minutes INT,
                theoretical_production_minutes INT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY unique_date (date)
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS oee_daily_summary`);
    }
}
