import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProductionDowntimeTable1742282066548
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE production_downtime (
                id INT AUTO_INCREMENT PRIMARY KEY,
                production_session_id INT NOT NULL,
                start_time DATETIME NOT NULL,
                end_time DATETIME,
                reason_code VARCHAR(50),
                reason_description TEXT,
                is_planned BOOLEAN DEFAULT FALSE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (production_session_id) REFERENCES production_session(id)
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS production_downtime`);
    }
}
