import { Test, TestingModule } from '@nestjs/testing';
import { ZeromqSourceService } from './zeromq-source.service';

describe('ZeromqSourceService', () => {
    let service: ZeromqSourceService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [ZeromqSourceService],
        }).compile();

        service = module.get<ZeromqSourceService>(ZeromqSourceService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });
});
