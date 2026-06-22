import { Test, TestingModule } from '@nestjs/testing';
import { ManualInspectionService } from './manual-inspection.service';

describe('ManualInspectionService', () => {
    let service: ManualInspectionService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [ManualInspectionService],
        }).compile();

        service = module.get<ManualInspectionService>(ManualInspectionService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });
});
