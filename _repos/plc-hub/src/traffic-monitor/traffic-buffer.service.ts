import { Injectable } from '@nestjs/common';
import { SignalEvent } from './dto/signal-event.dto';
import { LoggerService } from '../logger/logger.service';

/**
 * Service to buffer signal events for the Logic Analyzer
 * Maintains a circular buffer of the last ~30 seconds of traffic
 */
@Injectable()
export class TrafficBufferService {
    private buffer: SignalEvent[] = [];
    private readonly maxBufferSize = 1000; // Max events to store
    private readonly maxBufferAge = 30000; // 30 seconds in milliseconds

    constructor(private logger: LoggerService) {}

    /**
     * Add a signal event to the buffer
     */
    addEvent(
        signal: string,
        value: any,
        direction: 'inbound' | 'outbound',
        metadata?: { forced?: boolean; [key: string]: any },
    ): void {
        const event: SignalEvent = {
            timestamp: Date.now(),
            signal,
            value,
            direction,
            metadata,
        };

        this.buffer.push(event);

        // Remove oldest events if buffer exceeds max size
        if (this.buffer.length > this.maxBufferSize) {
            this.buffer.shift();
        }

        // Clean up old events (older than 30 seconds)
        this.cleanOldEvents();

        this.logger.debug(
            `Event added: ${signal}=${JSON.stringify(value)} [${direction}]`,
            'TrafficBufferService',
        );
    }

    /**
     * Get recent events, optionally filtered by timestamp
     */
    getRecentEvents(since?: number): SignalEvent[] {
        const now = Date.now();
        const cutoff = since || now - this.maxBufferAge;

        return this.buffer.filter(event => event.timestamp >= cutoff);
    }

    /**
     * Get all events in buffer
     */
    getAllEvents(): SignalEvent[] {
        return [...this.buffer];
    }

    /**
     * Clear the entire buffer
     */
    clearBuffer(): void {
        const count = this.buffer.length;
        this.buffer = [];
        this.logger.log(`Buffer cleared (${count} events removed)`, 'TrafficBufferService');
    }

    /**
     * Get buffer statistics
     */
    getStats(): {
        eventCount: number;
        oldestTimestamp: number | null;
        newestTimestamp: number | null;
        bufferAgeMs: number;
    } {
        const count = this.buffer.length;
        const oldest = count > 0 ? this.buffer[0].timestamp : null;
        const newest = count > 0 ? this.buffer[count - 1].timestamp : null;
        const age = oldest && newest ? newest - oldest : 0;

        return {
            eventCount: count,
            oldestTimestamp: oldest,
            newestTimestamp: newest,
            bufferAgeMs: age,
        };
    }

    /**
     * Remove events older than maxBufferAge
     */
    private cleanOldEvents(): void {
        const cutoff = Date.now() - this.maxBufferAge;
        const originalLength = this.buffer.length;

        this.buffer = this.buffer.filter(event => event.timestamp >= cutoff);

        const removed = originalLength - this.buffer.length;
        if (removed > 0) {
            this.logger.debug(`Cleaned ${removed} old events from buffer`, 'TrafficBufferService');
        }
    }
}
