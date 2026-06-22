import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsDefined } from 'class-validator';

export interface SignalConfig {
    name: string;
    direction: 'inbound' | 'outbound';
    type: 'boolean' | 'number' | 'string';
    description?: string;
    address?: string;
}

export class SignalConfigDto {
    @ApiProperty({ description: 'Signal name', example: 'TriggerState' })
    name!: string;

    @ApiProperty({
        description: 'Signal direction',
        enum: ['inbound', 'outbound'],
        example: 'inbound',
    })
    direction!: 'inbound' | 'outbound';

    @ApiProperty({
        description: 'Signal data type',
        enum: ['boolean', 'number', 'string'],
        example: 'boolean',
    })
    type!: 'boolean' | 'number' | 'string';

    @ApiPropertyOptional({
        description: 'Signal description',
        example: 'Trigger signal from PLC',
    })
    description?: string;

    @ApiPropertyOptional({
        description: 'Signal address',
        example: 'DB1.DBX0.0',
    })
    address?: string;
}

export class PlcConfigurationDto {
    @ApiProperty({
        description: 'List of configured signals',
        type: [SignalConfigDto],
    })
    signals!: SignalConfig[];

    @ApiProperty({ description: 'PLC connection status' })
    connected!: boolean;

    @ApiProperty({ description: 'Fieldbus protocol type' })
    protocol?: string;
}

export class ForceSignalDto {
    @ApiProperty({
        description: 'Signal name to force',
        example: 'SystemReady',
    })
    @IsString()
    @IsNotEmpty()
    signalName!: string;

    @ApiProperty({
        description: 'Value to set (boolean, number, or string)',
        oneOf: [{ type: 'boolean' }, { type: 'number' }, { type: 'string' }],
        example: true,
    })
    @IsDefined()
    value!: boolean | number | string;
}

export class TrafficEventDto {
    @ApiProperty({ description: 'Timestamp of the event' })
    timestamp!: string;

    @ApiProperty({ description: 'Direction: RX, TX, or SYS' })
    direction!: 'RX' | 'TX' | 'SYS';

    @ApiProperty({ description: 'Signal name' })
    signalName!: string;

    @ApiProperty({ description: 'Raw value' })
    value!: boolean | number | string;

    @ApiProperty({ description: 'Optional error message for SYS events' })
    error?: string;
}
