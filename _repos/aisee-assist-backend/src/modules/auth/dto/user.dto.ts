import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { UserRole } from '../entities/user.entity';

export class CreateUserDto {
    @ApiProperty({ example: 'newuser' })
    @IsString()
    @IsNotEmpty()
    username!: string;

    @ApiProperty({ example: 'password123' })
    @IsString()
    password!: string;

    @ApiProperty({ enum: ['user', 'admin'], example: 'user' })
    @IsEnum(['user', 'admin'])
    role!: UserRole;
}

export class UpdateUserDto {
    @ApiPropertyOptional({ example: 'newusername' })
    @IsString()
    @IsOptional()
    username?: string;

    @ApiPropertyOptional({ example: 'newpassword123' })
    @IsString()
    @IsOptional()
    password?: string;

    @ApiPropertyOptional({ enum: ['user', 'admin'], example: 'user' })
    @IsEnum(['user', 'admin'])
    @IsOptional()
    role?: UserRole;
}

export class UserResponseDto {
    @ApiProperty()
    id!: number;

    @ApiProperty()
    username!: string;

    @ApiProperty({ enum: ['user', 'admin'] })
    role!: UserRole;

    @ApiProperty()
    isSystemUser!: boolean;

    @ApiProperty()
    createdAt!: Date;

    @ApiProperty()
    updatedAt!: Date;
}
