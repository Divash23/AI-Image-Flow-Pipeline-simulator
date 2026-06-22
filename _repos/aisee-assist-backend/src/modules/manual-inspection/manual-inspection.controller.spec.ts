import { Test, TestingModule } from '@nestjs/testing';
import { ManualInspectionController } from './manual-inspection.controller';

describe('ManualInspectionController', () => {
    let controller: ManualInspectionController;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [ManualInspectionController],
        }).compile();

        controller = module.get<ManualInspectionController>(
            ManualInspectionController,
        );
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });
});
