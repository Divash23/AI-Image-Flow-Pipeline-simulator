import { Controller, Logger } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { ForceCommandHandlerService } from './force-command-handler.service';

interface ForceCommandDto {
    action: string;
    signalName: string;
    value: boolean | number | string;
}

interface ForceCommandResponse {
    success: boolean;
    error: string | null;
}

/**
 * Controller for handling force commands via ZeroMQ REP socket
 * Uses NestJS microservice pattern with @MessagePattern decorator
 */
@Controller()
export class ForceCommandController {
    private readonly logger = new Logger(ForceCommandController.name);

    constructor(private readonly forceCommandHandler: ForceCommandHandlerService) {}

    /**
     * Handle force-signal command
     * Message pattern matches the action from the command
     */
    @MessagePattern('force-signal')
    async handleForceSignal(data: [Buffer]): Promise<ForceCommandResponse> {
        try {
            // Parse command from buffer (backend sends entire command as JSON)
            const command: ForceCommandDto = JSON.parse(data[0].toString());

            if (!command.action || command.action !== 'force-signal') {
                return {
                    success: false,
                    error: `Invalid action: ${command.action || 'missing'}`,
                };
            }

            this.logger.log(`Force command received: ${command.signalName} = ${command.value}`);

            // Process the force command
            await this.forceCommandHandler.handleForceCommand(command);

            return {
                success: true,
                error: null,
            };
        } catch (error) {
            this.logger.error(`Error handling force command: ${(error as Error).message}`);
            return {
                success: false,
                error: (error as Error).message,
            };
        }
    }

    /**
     * Handle clear-forced-signals command
     * Clears all forced signal values when Force Mode is disabled
     */
    @MessagePattern('clear-forced-signals')
    async handleClearForcedSignals(data: [Buffer]): Promise<ForceCommandResponse> {
        try {
            const command = JSON.parse(data[0].toString());

            if (!command.action || command.action !== 'clear-forced-signals') {
                return {
                    success: false,
                    error: `Invalid action: ${command.action || 'missing'}`,
                };
            }

            this.logger.log('Clearing all forced signal states');

            // Clear all forced signals
            this.forceCommandHandler.clearAllForcedStates();

            return {
                success: true,
                error: null,
            };
        } catch (error) {
            this.logger.error(`Error clearing forced signals: ${(error as Error).message}`);
            return {
                success: false,
                error: (error as Error).message,
            };
        }
    }
}
