import { useState, useEffect, useRef } from 'react';
import { FaCheck, FaPause, FaCircle } from 'react-icons/fa6';
import { useTrafficMonitor } from '../hooks/useTrafficMonitor';

interface TrackConfig {
    label: string;
    defaultVisible: boolean;
}

const trackConfigs: TrackConfig[] = [
    { label: 'Control.Trigger', defaultVisible: true },
    { label: 'System.State', defaultVisible: true },
    // { label: 'Capture_Complete', defaultVisible: true },
    { label: 'Result.Overall', defaultVisible: true },
    { label: 'System.Heartbeat', defaultVisible: true },
];

// Timeline visualization constants
const TIMELINE_CONFIG = {
    WIDTH: 800, // Total timeline width in pixels
    DURATION: 30000, // Visible window duration in milliseconds (30 seconds)
    UPDATE_INTERVAL: 50, // Timeline update frequency in ms (20fps)
    MIN_BLOCK_WIDTH: 40, // Minimum width for state blocks (for visibility)
    TRIGGER_PULSE_WIDTH: 40, // Width of trigger pulse indicators
    RESULT_BLOCK_WIDTH: 80, // Width of result state blocks
    TIME_MARKER_INTERVAL: 5, // Time axis markers every N seconds
} as const;

export function Analyzer() {
    const [visibleTracks, setVisibleTracks] = useState<Record<string, boolean>>(() =>
        Object.fromEntries(trackConfigs.map(t => [t.label, t.defaultVisible])),
    );

    // Connect to traffic monitor and get events
    const { events, isPaused, pause, resume } = useTrafficMonitor();

    // Scrolling timeline state
    const [now, setNow] = useState(Date.now());
    const [cursorPosition, setCursorPosition] = useState<number | null>(null);
    const [cursorTime, setCursorTime] = useState<number | null>(null);
    const timelineRef = useRef<HTMLDivElement>(null);

    const toggleTrack = (label: string) => {
        setVisibleTracks(prev => ({ ...prev, [label]: !prev[label] }));
    };

    // Auto-update timeline to create scrolling effect (only when not paused)
    useEffect(() => {
        if (isPaused) {
            // When paused, freeze the timeline
            return;
        }

        const interval = setInterval(() => {
            setNow(Date.now());
        }, TIMELINE_CONFIG.UPDATE_INTERVAL);

        return () => {
            clearInterval(interval);
        };
    }, [isPaused]);

    // Helper: Convert timestamp to pixel position (newest on right, scrolls left)
    const timestampToPosition = (timestamp: number): number => {
        const age = now - timestamp; // How long ago
        return TIMELINE_CONFIG.WIDTH - (age / TIMELINE_CONFIG.DURATION) * TIMELINE_CONFIG.WIDTH;
    };

    // Helper: Convert pixel position to timestamp
    const positionToTimestamp = (position: number): number => {
        const age =
            ((TIMELINE_CONFIG.WIDTH - position) / TIMELINE_CONFIG.WIDTH) * TIMELINE_CONFIG.DURATION;
        return now - age;
    };

    // Helper: Get events visible in current timeline window
    const getVisibleEvents = (signalName: string) => {
        return events.filter(
            e => e.signal === signalName && now - e.timestamp < TIMELINE_CONFIG.DURATION,
        );
    };

    // Get latest heartbeat
    const heartbeatEvents = getVisibleEvents('system.heartbeat');
    const currentHeartbeat =
        heartbeatEvents.length > 0
            ? (heartbeatEvents[heartbeatEvents.length - 1].value as number)
            : 0;

    // Mouse handlers for cursor
    const handleTimelineMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!timelineRef.current) {
            return;
        }
        const rect = timelineRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        setCursorPosition(x);
        setCursorTime(positionToTimestamp(x));
    };

    const handleTimelineMouseLeave = () => {
        setCursorPosition(null);
        setCursorTime(null);
    };

    // Format time for display
    const formatTime = (timestamp: number): string => {
        const date = new Date(timestamp);
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const seconds = date.getSeconds().toString().padStart(2, '0');
        const ms = date.getMilliseconds().toString().padStart(3, '0');
        return `${hours}:${minutes}:${seconds}.${ms}`;
    };

    // Format relative time (e.g., "-5.2s")
    const formatRelativeTime = (timestamp: number): string => {
        const diff = (timestamp - now) / 1000;
        return `${diff.toFixed(1)}s`;
    };

    return (
        <div className="analyzer-layout">
            {/* Sidebar */}
            <div className="analyzer-sidebar">
                <div className="sidebar-header">VISIBLE TRACKS</div>
                {trackConfigs.map(track => (
                    <div
                        key={track.label}
                        className={`sidebar-item${visibleTracks[track.label] ? ' checked' : ''}`}
                        onClick={() => toggleTrack(track.label)}
                    >
                        <div className="checkbox-mock">
                            {visibleTracks[track.label] && <FaCheck />}
                        </div>
                        {track.label}
                    </div>
                ))}
            </div>

            {/* Graph Area */}
            <div
                className="graph-area"
                ref={timelineRef}
                onMouseMove={handleTimelineMouseMove}
                onMouseLeave={handleTimelineMouseLeave}
            >
                {/* Interactive Cursor */}
                {cursorPosition !== null && cursorTime !== null && (
                    <>
                        <div className="cursor-line" style={{ left: cursorPosition }} />
                        <div className="cursor-label" style={{ left: cursorPosition }}>
                            {formatTime(cursorTime)} ({formatRelativeTime(cursorTime)})
                        </div>
                    </>
                )}

                {/* Time Axis - Dynamic markers */}
                <div className="time-axis">
                    {Array.from({
                        length:
                            TIMELINE_CONFIG.DURATION / 1000 / TIMELINE_CONFIG.TIME_MARKER_INTERVAL +
                            1,
                    }).map((_, i) => {
                        const secondsAgo = i * TIMELINE_CONFIG.TIME_MARKER_INTERVAL;
                        const position =
                            TIMELINE_CONFIG.WIDTH -
                            (secondsAgo / (TIMELINE_CONFIG.DURATION / 1000)) *
                                TIMELINE_CONFIG.WIDTH;
                        return (
                            <div key={i} className="time-marker" style={{ left: position }}>
                                -{secondsAgo}s
                            </div>
                        );
                    })}
                </div>

                {/* Trigger Track - Binary Digital Signal (High/Low) */}
                {visibleTracks['Control.Trigger'] && (
                    <div className="track">
                        <div className="track-label">Trigger</div>
                        <div className="waveform">
                            <div className="wave-line" />
                            {(() => {
                                const triggerEvents = getVisibleEvents('control.trigger');

                                // Render trigger pulses on timeline
                                return triggerEvents.map((event, idx) => {
                                    const position = timestampToPosition(event.timestamp);
                                    const isHigh = event.value as boolean;

                                    if (
                                        !isHigh ||
                                        position < 0 ||
                                        position > TIMELINE_CONFIG.WIDTH
                                    ) {
                                        return null;
                                    }

                                    return (
                                        <div
                                            key={idx}
                                            className="pulse"
                                            style={{
                                                left: position,
                                                width: TIMELINE_CONFIG.TRIGGER_PULSE_WIDTH,
                                            }}
                                        />
                                    );
                                });
                            })()}
                        </div>
                    </div>
                )}

                {/* System State Track */}
                {visibleTracks['System.State'] && (
                    <div className="track">
                        <div className="track-label">Sys.State</div>
                        <div className="waveform">
                            {(() => {
                                const stateEvents = getVisibleEvents('system.state');

                                if (stateEvents.length === 0) {
                                    return (
                                        <div
                                            className="state-block"
                                            style={{
                                                left: 0,
                                                width: TIMELINE_CONFIG.WIDTH,
                                                background: 'var(--status-ok)',
                                            }}
                                        >
                                            READY
                                        </div>
                                    );
                                }

                                // Build timeline blocks showing state changes over time
                                const blocks = [];
                                let lastBlockEnd = 0; // Track where the last block ended to prevent overlaps

                                // Start with initial state (before first event in window)
                                const firstEventPos = timestampToPosition(stateEvents[0].timestamp);
                                if (firstEventPos > 0) {
                                    // Fill from left edge to first event
                                    blocks.push({
                                        left: 0,
                                        width: firstEventPos,
                                        state: 'READY',
                                        color: 'var(--status-ok)',
                                    });
                                    lastBlockEnd = firstEventPos;
                                }

                                // Create blocks for each state transition
                                stateEvents.forEach((event, index) => {
                                    const nextEvent = stateEvents[index + 1];
                                    const startPos = timestampToPosition(event.timestamp);
                                    const endPos = nextEvent
                                        ? timestampToPosition(nextEvent.timestamp)
                                        : TIMELINE_CONFIG.WIDTH;

                                    const state = event.value as string;

                                    // Calculate natural width based on duration
                                    const naturalWidth = endPos - startPos;

                                    // Adjust start position to prevent overlap with previous block
                                    const adjustedLeft = Math.max(
                                        lastBlockEnd,
                                        Math.max(0, startPos),
                                    );

                                    // Recalculate width if we had to adjust the start position
                                    let finalWidth = naturalWidth;
                                    if (adjustedLeft > startPos) {
                                        // Block was pushed right, reduce width accordingly
                                        finalWidth = Math.max(0, endPos - adjustedLeft);
                                    }

                                    // Apply minimum width for visibility (especially for BUSY states)
                                    if (
                                        finalWidth > 0 &&
                                        finalWidth < TIMELINE_CONFIG.MIN_BLOCK_WIDTH
                                    ) {
                                        finalWidth = TIMELINE_CONFIG.MIN_BLOCK_WIDTH;
                                    }

                                    if (adjustedLeft < TIMELINE_CONFIG.WIDTH && finalWidth > 0) {
                                        blocks.push({
                                            left: adjustedLeft,
                                            width: finalWidth,
                                            state,
                                            color:
                                                state === 'READY'
                                                    ? 'var(--status-ok)'
                                                    : state === 'BUSY'
                                                      ? '#f59e0b'
                                                      : '#666',
                                        });
                                        // Update where this block ends (with the minimum width applied)
                                        lastBlockEnd = adjustedLeft + finalWidth;
                                    }
                                });

                                return blocks.map((block, idx) => (
                                    <div
                                        key={idx}
                                        className="state-block"
                                        style={{
                                            left: block.left,
                                            width: block.width,
                                            background: block.color,
                                        }}
                                    >
                                        {block.state}
                                    </div>
                                ));
                            })()}
                        </div>
                    </div>
                )}

                {/* Result.Overall Track */}
                {visibleTracks['Result.Overall'] && (
                    <div className="track">
                        <div className="track-label">Result</div>
                        <div className="waveform">
                            {(() => {
                                const resultEvents = getVisibleEvents('result.overallState');

                                if (resultEvents.length === 0) {
                                    return <div className="wave-line" />;
                                }

                                // Render result blocks on timeline
                                return resultEvents.map((event, idx) => {
                                    const position = timestampToPosition(event.timestamp);
                                    const result = event.value as string;

                                    if (position < 0 || position > TIMELINE_CONFIG.WIDTH) {
                                        return null;
                                    }

                                    return (
                                        <div
                                            key={idx}
                                            className="state-block"
                                            style={{
                                                left: position,
                                                width: TIMELINE_CONFIG.RESULT_BLOCK_WIDTH,
                                                background:
                                                    result === 'OK'
                                                        ? 'var(--status-ok)'
                                                        : result === 'NOK'
                                                          ? 'var(--status-nok)'
                                                          : '#666',
                                            }}
                                        >
                                            {result}
                                        </div>
                                    );
                                });
                            })()}
                        </div>
                    </div>
                )}

                {/* Heartbeat Track */}
                {visibleTracks['System.Heartbeat'] && (
                    <div className="track">
                        <div className="track-label">Heartbeat</div>
                        <div className="waveform">
                            <div className="wave-line" />
                            {/* Show current heartbeat count on left */}
                            <div
                                style={{
                                    position: 'absolute',
                                    left: 10,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    fontSize: 14,
                                    color: 'var(--accent-primary)',
                                }}
                            >
                                {currentHeartbeat}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Floating Controls */}
            <div className="analyzer-controls">
                {!isPaused ? (
                    <button className="btn" onClick={pause}>
                        <FaPause /> Pause
                    </button>
                ) : (
                    <button className="btn" onClick={resume}>
                        <FaCircle /> Resume
                    </button>
                )}
                <button
                    className="btn"
                    style={{ color: isPaused ? 'var(--status-warning)' : 'var(--status-nok)' }}
                >
                    <FaCircle /> {isPaused ? 'Paused' : 'Live'}
                </button>
            </div>
        </div>
    );
}
