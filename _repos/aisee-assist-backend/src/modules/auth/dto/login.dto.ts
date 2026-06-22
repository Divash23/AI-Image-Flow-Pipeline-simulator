import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
    @ApiProperty({ example: 'admin' })
    @IsString()
    @IsNotEmpty()
    username!: string;

    @ApiProperty({ example: 'password123' })
    @IsString()
    @IsNotEmpty()
    password!: string;
}

export class LoginResponseDto {
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIs...' })
    accessToken!: string;

    @ApiProperty({ example: { id: 1, username: 'admin', role: 'admin' } })
    user!: {
        id: number;
        username: string;
        role: string;
    };
}
