import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InspectionResultEntity } from './inspection-result.entity';
import { ImageResultEntity } from './image-result.entity';
import { ImageEntity } from '../image/image.entity';

@Injectable()
export class InspectionResultService {
    private readonly logger = new Logger(InspectionResultService.name);

    constructor(
        @InjectRepository(InspectionResultEntity)
        private readonly _inspectionResultRepository: Repository<InspectionResultEntity>,
        @InjectRepository(ImageResultEntity)
        private readonly _imageResultRepository: Repository<ImageResultEntity>,
        @InjectRepository(ImageEntity)
        private readonly _imageRepository: Repository<ImageEntity>,
    ) {}
}
