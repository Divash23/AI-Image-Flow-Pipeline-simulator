import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';
import { Logger } from '@nestjs/common';

export class AddTokenInvalidatedAt1767260952893 implements MigrationInterface {
    private readonly logger = new Logger('AddTokenInvalidatedAt Migration');

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if column already exists (idempotent migration)
        const table = await queryRunner.getTable('user');
        if (table?.findColumnByName('token_invalidated_at')) {
            this.logger.log(
                'tokenInvalidatedAt column already exists, skipping',
            );
            return;
        }

        await queryRunner.addColumn(
            'user',
            new TableColumn({
                name: 'token_invalidated_at',
                type: 'datetime',
                isNullable: true,
                default: null,
            }),
        );

        this.logger.log('Added tokenInvalidatedAt column to user table');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn('user', 'token_invalidated_at');
    }
}
