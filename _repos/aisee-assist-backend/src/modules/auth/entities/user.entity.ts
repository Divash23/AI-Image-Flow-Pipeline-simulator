import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

export type UserRole = 'user' | 'admin';

@Entity('user')
export class UserEntity {
    @ApiProperty({
        description: 'Unique identifier of the user',
        example: 1,
    })
    @PrimaryGeneratedColumn()
    id!: number;

    @ApiProperty({
        description: 'Username for login',
        example: 'admin',
    })
    @Column({ type: 'varchar', length: 255, unique: true })
    username!: string;

    @Column({ type: 'varchar', length: 255 })
    passwordHash!: string;

    @ApiProperty({
        description: 'User role',
        enum: ['user', 'admin'],
        example: 'admin',
    })
    @Column({ type: 'enum', enum: ['user', 'admin'], default: 'user' })
    role!: UserRole;

    @ApiProperty({
        description: 'Whether this is a system user that cannot be deleted',
        example: false,
    })
    @Column({ type: 'boolean', default: false })
    isSystemUser!: boolean;

    @ApiProperty({
        description: 'Timestamp when the user was created',
    })
    @CreateDateColumn()
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the user was last updated',
    })
    @UpdateDateColumn()
    updatedAt!: Date;

    @Column({ type: 'timestamp', nullable: true, default: null })
    tokenInvalidatedAt!: Date | null;
}
