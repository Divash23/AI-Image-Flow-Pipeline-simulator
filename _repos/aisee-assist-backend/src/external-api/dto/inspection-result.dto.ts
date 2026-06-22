import { ApiProperty } from '@nestjs/swagger';

export class InspectionResultDto {
    @ApiProperty({ description: 'ID of the component' })
    componentId!: string;

    @ApiProperty({
        description:
            'Result code (0=OK, 1=Kratzer, 2=Kerbe, 3=Kleberest, 99=Systemfehler)',
        enum: [0, 1, 2, 3, 99],
    })
    resultCode!: number;

    @ApiProperty({ description: 'Unix timestamp of the inspection' })
    timestamp!: number;
}
