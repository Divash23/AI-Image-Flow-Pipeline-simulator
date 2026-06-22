import { InspectionResult } from './inspection-result.interface';
import { OutboundSignals } from '../types/outbound-signals.type';

/**
 * Signal mapper interface
 * Defines contract for mapping inspection results to outbound signals
 */
export interface ISignalMapper {
    /**
     * Map an inspection result to outbound signals
     * @param result The inspection result to map
     * @returns Mapped outbound signals
     */
    mapToOutboundSignals(result: InspectionResult): OutboundSignals;

    /**
     * Get current system state for signals
     */
    getCurrentState(): OutboundSignals;
}
