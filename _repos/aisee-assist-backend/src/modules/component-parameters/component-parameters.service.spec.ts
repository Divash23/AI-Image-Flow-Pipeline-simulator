import { ComponentParametersSchemaEntity } from './component-parameters-schema.entity';
import { ComponentParametersService } from './component-parameters.service';

type RepositoryMock = {
    findOne: jest.Mock;
    update: jest.Mock;
    insert: jest.Mock;
};

const createRepository = (
    record: Partial<ComponentParametersSchemaEntity> | null = null,
): RepositoryMock => ({
    findOne: jest.fn().mockResolvedValue(record),
    update: jest.fn().mockResolvedValue(undefined),
    insert: jest.fn().mockResolvedValue(undefined),
});

describe('ComponentParametersService', () => {
    it('restores persisted active parameters from the schema JSON column on startup', async () => {
        const repository = createRepository({
            id: 7,
            schema: {
                enabled: true,
                parameters: [{ id: 'partNumber', label: 'Part', type: 'text' }],
            },
            activeParameters: {
                partNumber: 'PN-100',
                nested: { shift: 'early' },
            },
        });
        const service = new ComponentParametersService(repository as any);

        await service.onModuleInit();

        expect(service.getActiveParameters()).toEqual({
            partNumber: 'PN-100',
            nested: { shift: 'early' },
        });
        await expect(service.getSchema()).resolves.toEqual({
            enabled: true,
            parameters: [{ id: 'partNumber', label: 'Part', type: 'text' }],
        });
    });

    it('keeps active parameters empty when the column is null', async () => {
        const repository = createRepository({
            id: 7,
            schema: { enabled: false, parameters: [] },
            activeParameters: null,
        });
        const service = new ComponentParametersService(repository as any);

        await service.onModuleInit();

        expect(service.getActiveParameters()).toBeNull();
    });

    it('persists active parameters into the schema row JSON column', async () => {
        const repository = createRepository({
            id: 7,
            schema: { enabled: false, parameters: [] },
            activeParameters: null,
        });
        const service = new ComponentParametersService(repository as any);

        await service.submitActiveParameters({
            partNumber: 'PN-200',
            measurements: [1, 2, 3],
        });

        expect(repository.update).toHaveBeenCalledWith(7, {
            activeParameters: {
                partNumber: 'PN-200',
                measurements: [1, 2, 3],
            },
        });
        expect(service.getActiveParameters()).toEqual({
            partNumber: 'PN-200',
            measurements: [1, 2, 3],
        });
    });

    it('creates a schema row when active parameters are submitted before a schema is saved', async () => {
        const repository = createRepository(null);
        const service = new ComponentParametersService(repository as any);

        await service.submitActiveParameters({ partNumber: 'PN-300' });

        expect(repository.insert).toHaveBeenCalledWith({
            schema: { enabled: false, parameters: [] },
            activeParameters: { partNumber: 'PN-300' },
        });
    });
});
