import { MigrationInterface, QueryRunner } from 'typeorm';
import { Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

export class SeedAdminUser1766782914383 implements MigrationInterface {
    private readonly logger = new Logger('SeedAdminUser Migration');
    private readonly DEFAULT_USERNAME = 'ai.see';
    private readonly DEFAULT_PASSWORD = 'a1b2-c3d4-e5f6-g7h8';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if admin user already exists
        const existingAdmin = await queryRunner.query(
            `SELECT id FROM user WHERE role = 'admin' LIMIT 1`,
        );

        if (existingAdmin && existingAdmin.length > 0) {
            this.logger.log('Admin user already exists, skipping seeding');
            return;
        }

        // Seed default admin user
        const username = process.env.ADMIN_USERNAME || this.DEFAULT_USERNAME;
        const password = process.env.ADMIN_PASSWORD || this.DEFAULT_PASSWORD;
        const isUsingFallback = !process.env.ADMIN_PASSWORD;

        const passwordHash = await bcrypt.hash(password, 10);

        await queryRunner.query(
            `INSERT INTO user (username, password_hash, role, is_system_user) VALUES (?, ?, 'admin', true)`,
            [username, passwordHash],
        );

        // Log credentials for visibility
        if (isUsingFallback) {
            this.logger.warn(
                `\n` +
                    `╔══════════════════════════════════════════════════════════════╗\n` +
                    `║              DEFAULT ADMIN USER CREATED                      ║\n` +
                    `╠══════════════════════════════════════════════════════════════╣\n` +
                    `║  Username: ${username.padEnd(49)}║\n` +
                    `║  Password: ${password.padEnd(49)}║\n` +
                    `║                                                              ║\n` +
                    `║  ⚠️  Using DEFAULT fallback password!                        ║\n` +
                    `║  ⚠️  Set ADMIN_PASSWORD env var for production!              ║\n` +
                    `║  ⚠️  Change password after first login!                      ║\n` +
                    `╚══════════════════════════════════════════════════════════════╝`,
            );
        } else {
            this.logger.warn(
                `\n` +
                    `╔══════════════════════════════════════════════════════════════╗\n` +
                    `║              DEFAULT ADMIN USER CREATED                      ║\n` +
                    `╠══════════════════════════════════════════════════════════════╣\n` +
                    `║  Username: ${username.padEnd(49)}║\n` +
                    `║  Password: (from ADMIN_PASSWORD environment variable)       ║\n` +
                    `╚══════════════════════════════════════════════════════════════╝`,
            );
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove the seeded admin user
        await queryRunner.query(
            `DELETE FROM user WHERE role = 'admin' AND is_system_user = true`,
        );
    }
}
