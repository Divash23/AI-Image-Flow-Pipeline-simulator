import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddTypeToImageResult1737970454231 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn(
            'image_result',
            new TableColumn({
                name: 'type',
                type: 'enum',
                enum: ['predicted', 'manual'],
                default: "'predicted'",
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn('image_result', 'type');
    }
}
