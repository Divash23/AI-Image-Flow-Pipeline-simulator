import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlterComponentTableForOee1742282055124
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE component
            ADD COLUMN production_session_id INT,
            ADD COLUMN cycle_start_time DATETIME,
            ADD COLUMN cycle_end_time DATETIME,
            ADD COLUMN theoretical_cycle_time_seconds INT,
            ADD CONSTRAINT FK_component_production_session 
            FOREIGN KEY (production_session_id) 
            REFERENCES production_session(id)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE component
            DROP FOREIGN KEY FK_component_production_session,
            DROP COLUMN production_session_id,
            DROP COLUMN cycle_start_time,
            DROP COLUMN cycle_end_time,
            DROP COLUMN theoretical_cycle_time_seconds
        `);
    }
}
