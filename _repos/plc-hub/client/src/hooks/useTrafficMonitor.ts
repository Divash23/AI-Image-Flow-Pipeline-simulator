import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

export interface SignalEvent {
    timestamp: number;
    signal: string;
    value: unknown;
    direction: 'inbound' | 'outbound';
    metadata?: {
        forced?: boolean;
        cleared?: boolean;
        [key: string]: unknown;
    };
}

interface TrafficStats {
    eventCount: number;
    oldestTimestamp: number | null;
    newestTimestamp: number | null;
    bufferAgeMs: number;
}

export function useTrafficMonitor() {
    const [events, setEvents] = useState<SignalEvent[]>([]);
    const [isPaused, setIsPaused] = useState(false);
    const [isConnected, setIsConnected] = useState(false);
    const [stats, setStats] = useState<TrafficStats | null>(null);
    const socketRef = useRef<Socket | null>(null);
    const isPausedRef = useRef(false);

    useEffect(() => {
        // Connect to WebSocket
        const socket = io('/hub/traffic', {
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionAttempts: 5,
        });

        socketRef.current = socket;

        // Connection events
        socket.on('connect', () => {
            setIsConnected(true);
            // Subscribe to events
            socket.emit('subscribe');
        });

        socket.on('disconnect', () => {
            setIsConnected(false);
        });

        socket.on('connect_error', () => {
            setIsConnected(false);
        });

        // Receive buffer history on connect
        socket.on('history', (history: SignalEvent[]) => {
            setEvents(history);
        });

        // Receive new events in real-time
        socket.on('signal:event', (event: SignalEvent) => {
            if (!isPausedRef.current) {
                setEvents(prev => {
                    const updated = [...prev, event];
                    // Keep only last 1000 events in frontend
                    return updated.slice(-1000);
                });
            }
        });

        // Buffer cleared event
        socket.on('buffer-cleared', () => {
            setEvents([]);
        });

        // Stats update
        socket.on('stats', (statsData: TrafficStats) => {
            setStats(statsData);
        });

        // Paused confirmation
        socket.on('paused', (paused: boolean) => {
            isPausedRef.current = paused;
            setIsPaused(paused);
        });

        // Cleanup on unmount
        return () => {
            socket.disconnect();
        };
    }, [isPaused]);

    // Pause streaming
    const pause = () => {
        isPausedRef.current = true;
        setIsPaused(true);
        if (socketRef.current) {
            socketRef.current.emit('pause');
        }
    };

    // Resume streaming
    const resume = () => {
        isPausedRef.current = false;
        setIsPaused(false);
        if (socketRef.current) {
            socketRef.current.emit('resume');
        }
    };

    // Clear buffer
    const clearBuffer = () => {
        if (socketRef.current) {
            socketRef.current.emit('clear');
            setEvents([]);
        }
    };

    // Get stats
    const getStats = () => {
        if (socketRef.current) {
            socketRef.current.emit('get-stats');
        }
    };

    return {
        events,
        isPaused,
        isConnected,
        stats,
        pause,
        resume,
        clearBuffer,
        getStats,
    };
}
