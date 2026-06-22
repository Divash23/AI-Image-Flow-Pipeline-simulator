import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ReclassifyLabelDto {
    @ApiProperty({
        description: 'New label to assign to this detection',
        example: 'Dent',
    })
    @IsString()
    @IsNotEmpty()
    newLabel!: string;

    @ApiProperty({
        description: 'Optional free-text comment for the annotation',
        example: 'Visible only under certain lighting',
        required: false,
    })
    @IsOptional()
    @IsString()
    comment?: string;
}
