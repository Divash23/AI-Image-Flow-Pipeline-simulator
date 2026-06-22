import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropFilepathFromImageResult1737970427569
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn('image_result', 'filepath');
    }

    // eslint-disable-next-line @typescript-eslint/no-empty-function
    public async down(_queryRunner: QueryRunner): Promise<void> {}
}
