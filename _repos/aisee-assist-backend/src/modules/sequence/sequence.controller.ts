import { Controller, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { SequenceService } from './sequence.service';

@Controller('sequence')
export class SequenceController {
    constructor(private readonly sequenceService: SequenceService) {}

    @Post('stop')
    @HttpCode(HttpStatus.OK)
    async stopSequence(): Promise<{ success: boolean; message: string }> {
        await this.sequenceService.stopSequence();
        return {
            success: true,
            message: 'Stop command sent successfully',
        };
    }
}
