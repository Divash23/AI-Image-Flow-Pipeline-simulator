import { IsIn } from 'class-validator';

export class SetUploadModeDto {
    @IsIn(['instant', 'deferred'])
    mode!: 'instant' | 'deferred';
}
