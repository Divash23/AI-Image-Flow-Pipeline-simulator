import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropPpTables1754299635295 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('pp_rule_condition', true);
    await queryRunner.dropTable('pp_rule', true);
    await queryRunner.dropTable('pp_rule_preset', true);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {}
}
