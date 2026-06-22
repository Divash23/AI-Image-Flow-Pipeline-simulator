import { MigrationInterface, QueryRunner, Table } from 'typeorm';
import { Logger } from '@nestjs/common';

export class CreateUserTable1766782914382 implements MigrationInterface {
    private readonly logger = new Logger('CreateUserTable Migration');

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if table already exists (idempotent migration)
        const tableExists = await queryRunner.hasTable('user');
        if (tableExists) {
            this.logger.log('User table already exists, skipping creation');
            return;
        }

        // Create user table
        await queryRunner.createTable(
            new Table({
                name: 'user',
                columns: [
                    {
                        name: 'id',
                        isPrimary: true,
                        type: 'int',
                        isGenerated: true,
                        generationStrategy: 'increment',
                    },
                    {
                        name: 'username',
                        type: 'varchar',
                        length: '255',
                        isUnique: true,
                    },
                    {
                        name: 'password_hash',
                        type: 'varchar',
                        length: '255',
                    },
                    {
                        name: 'role',
                        type: 'enum',
                        enum: ['user', 'admin'],
                        default: "'user'",
                    },
                    {
                        name: 'is_system_user',
                        type: 'boolean',
                        default: false,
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

        this.logger.log('User table created successfully');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable('user', false);
    }
}
