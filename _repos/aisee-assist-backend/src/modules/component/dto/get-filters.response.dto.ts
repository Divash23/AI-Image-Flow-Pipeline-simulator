import { ApiProperty } from '@nestjs/swagger';

export class GetFiltersResponseDto {
    @ApiProperty({
        description: 'List of unique capture IDs available in the system',
        type: [String],
        example: ['capture_123', 'capture_456', 'capture_789'],
    })
    captureIds!: string[];

    @ApiProperty({
        description:
            'List of defect types available for filtering, always includes "Ok"',
        type: [String],
        example: ['Ok', 'Scratch', 'Dent', 'Stain', 'Crack'],
    })
    defectTypes!: string[];
}
