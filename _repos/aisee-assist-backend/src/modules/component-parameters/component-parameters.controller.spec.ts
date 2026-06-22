import { ComponentParametersController } from './component-parameters.controller';

describe('ComponentParametersController', () => {
    it('returns activeParameters alongside the backward-compatible parameters field', async () => {
        const service = {
            getActiveParameters: jest
                .fn()
                .mockReturnValue({ partNumber: 'PN-100' }),
            getSchema: jest
                .fn()
                .mockResolvedValue({ enabled: true, parameters: [] }),
        };
        const controller = new ComponentParametersController(service as any);

        await expect(controller.getActiveParameters()).resolves.toEqual({
            parameters: { partNumber: 'PN-100' },
            activeParameters: { partNumber: 'PN-100' },
            schema: { enabled: true, parameters: [] },
        });
    });

    it('accepts activeParameters in submit requests', async () => {
        const service = {
            validateParameters: jest.fn().mockResolvedValue({
                valid: true,
                errors: [],
            }),
            submitActiveParameters: jest
                .fn()
                .mockResolvedValue({ partNumber: 'PN-200' }),
        };
        const controller = new ComponentParametersController(service as any);

        await expect(
            controller.submitActiveParameters({
                activeParameters: { partNumber: 'PN-200' },
            }),
        ).resolves.toEqual({
            success: true,
            message: 'Active parameters set for next inspection',
            parameters: { partNumber: 'PN-200' },
            activeParameters: { partNumber: 'PN-200' },
        });
        expect(service.validateParameters).toHaveBeenCalledWith({
            partNumber: 'PN-200',
        });
        expect(service.submitActiveParameters).toHaveBeenCalledWith({
            partNumber: 'PN-200',
        });
    });
});
