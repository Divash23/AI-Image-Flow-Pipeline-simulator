import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateComponentTable1736245027869 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(
            new Table({
                name: 'component',
                columns: [
                    {
                        name: 'id',
                        isPrimary: true,
                        type: 'varchar',
                        length: '255',
                        isUnique: true,
                    },
                    {
                        name: 'timestamp',
                        type: 'datetime',
                    },
                    {
                        name: 'created_at',
                        type: 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                    },
                    {
                        name: 'updated_at',
                        type: 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                        onUpdate: 'CURRENT_TIMESTAMP',
                    },
                ],
            }),
        );
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable('components');
    }
}
