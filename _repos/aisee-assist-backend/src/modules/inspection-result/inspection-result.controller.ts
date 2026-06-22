import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InspectionResultService } from './inspection-result.service';

@ApiTags('inspection-results')
@Controller('inspection-results')
export class InspectionResultController {
    constructor(
        private readonly _inspectionResultService: InspectionResultService,
    ) {}
}
