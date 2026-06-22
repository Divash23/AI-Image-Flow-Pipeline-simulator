import { Test, TestingModule } from '@nestjs/testing';
import { WebsocketService } from './websocket.service';
import { WebsocketGateway } from './websocket.gateway';

describe('WebsocketService', () => {
    let service: WebsocketService;
    let emit: jest.Mock;

    beforeEach(async () => {
        emit = jest.fn();
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                WebsocketService,
                {
                    provide: WebsocketGateway,
                    useValue: {
                        server: { emit },
                        emitToUser: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<WebsocketService>(WebsocketService);
    });

    afterEach(() => {
        service.onModuleDestroy();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    it('should still emit default sequence events', () => {
        const event = {
            sequenceName: 'default',
            sequenceUid: 'uid-1',
            currentStep: 1,
            totalSteps: 3,
            timestamp: Date.now(),
        };

        service.emitSequenceStarted(event);

        expect(emit).toHaveBeenCalledWith('sequence:started', event);
    });

    it('should not expose At-Line event emitters', () => {
        expect('emitAtLineStarted' in service).toBe(false);
        expect('emitAtLineFinished' in service).toBe(false);
        expect('emitAtLineStopped' in service).toBe(false);
        expect('emitAtLineError' in service).toBe(false);
    });
});
