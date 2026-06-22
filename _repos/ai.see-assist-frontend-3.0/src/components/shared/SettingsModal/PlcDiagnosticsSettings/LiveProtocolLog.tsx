import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { io, Socket } from 'socket.io-client';
import { useConfigStore } from '../../../../store/configStore';
import { useAuthStore } from '../../../../store/authStore';
import './LiveProtocolLog.css';

interface TrafficEvent {
  timestamp: string;
  direction: 'RX' | 'TX' | 'SYS';
  signalName: string;
  value: boolean | number | string;
  error?: string;
}

interface LiveProtocolLogProps {
  onSignalStateUpdate?: (
    update:
      | Record<string, boolean | number | string>
      | ((
          prev: Record<string, boolean | number | string>
        ) => Record<string, boolean | number | string>)
  ) => void;
}

export const LiveProtocolLog: React.FC<LiveProtocolLogProps> = ({
  onSignalStateUpdate,
}) => {
  const { t } = useTranslation();
  const [events, setEvents] = useState<TrafficEvent[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [filter, setFilter] = useState<string>('');
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const logContainerRef = useRef<HTMLDivElement>(null);
  const { getSocketConnectionConfig } = useConfigStore();
  const { token } = useAuthStore();

  // Use refs to avoid reconnection loops
  const isPausedRef = useRef(isPaused);
  const onSignalStateUpdateRef = useRef(onSignalStateUpdate);

  // Update refs when values change (without triggering reconnection)
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    onSignalStateUpdateRef.current = onSignalStateUpdate;
  }, [onSignalStateUpdate]);

  // Connect to PLC Hub traffic monitoring WebSocket
  useEffect(() => {
    let mounted = true;
    let hubSocket: Socket | null = null;

    const connect = async () => {
      try {
        const { url, path } = await getSocketConnectionConfig();

        hubSocket = io(`${url}/ws/hub`, {
          path,
          auth: {
            token: token || undefined,
          },
          reconnection: true,
          reconnectionAttempts: 5,
          reconnectionDelay: 1000,
        });

        hubSocket.on('connect', () => {
          console.log('[PLC Hub] WebSocket connected');
          if (mounted) {
            setIsConnected(true);
            hubSocket?.emit('subscribe-traffic');
          }
        });

        hubSocket.on(
          'signal-states',
          (states: Record<string, boolean | number | string>) => {
            if (mounted && onSignalStateUpdateRef.current) {
              onSignalStateUpdateRef.current(states);
            }
          }
        );

        hubSocket.on('disconnect', () => {
          console.log('[PLC Hub] WebSocket disconnected');
          if (mounted) {
            setIsConnected(false);
          }
        });

        hubSocket.on('connect_error', error => {
          console.error('[PLC Hub] Connection error:', error);
          if (mounted) {
            setIsConnected(false);
          }
        });

        hubSocket.on('traffic-event', (event: TrafficEvent) => {
          if (mounted && !isPausedRef.current) {
            setEvents(prev => {
              const newEvents = [...prev, event];
              // Keep only last 1000 events to prevent memory issues
              return newEvents.slice(-1000);
            });
          }
        });

        hubSocket.on(
          'signal-update',
          (data: {
            signalName: string;
            value: boolean | number | string;
            timestamp: string;
          }) => {
            if (mounted) {
              // Update signal states
              if (onSignalStateUpdateRef.current) {
                onSignalStateUpdateRef.current(prev => ({
                  ...prev,
                  [data.signalName]: data.value,
                }));
              }

              // Note: We don't log signal-update events here because they're
              // already logged via traffic-event from the backend.
              // This prevents duplicate RX entries in the log.
            }
          }
        );

        if (mounted) {
          setSocket(hubSocket);
        }
      } catch (error) {
        console.error('[PLC Hub] Failed to connect:', error);
        if (mounted) {
          setIsConnected(false);
        }
      }
    };

    connect();

    return () => {
      mounted = false;
      if (hubSocket) {
        hubSocket.disconnect();
        hubSocket = null;
      }
    };
  }, [getSocketConnectionConfig, token]); // Only reconnect if backend URL or token changes

  // Auto-scroll to bottom when new events arrive
  useEffect(() => {
    if (logContainerRef.current && !isPaused) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [events, isPaused]);

  const handlePause = () => {
    setIsPaused(!isPaused);
    if (socket) {
      socket.emit('pause-stream', { paused: !isPaused });
    }
  };

  const handleClear = () => {
    setEvents([]);
  };

  const filteredEvents = filter
    ? events.filter(
        e =>
          e.signalName.toLowerCase().includes(filter.toLowerCase()) ||
          e.direction.toLowerCase().includes(filter.toLowerCase())
      )
    : events;

  const getEventColor = (direction: string) => {
    switch (direction) {
      case 'RX':
        return 'var(--plc-log-rx)';
      case 'TX':
        return 'var(--plc-log-tx)';
      case 'SYS':
        return 'var(--plc-log-sys)';
      default:
        return 'var(--plc-log-text)';
    }
  };

  return (
    <div className="live-protocol-log">
      <div className="log-header">
        <h3>
          {t(
            'settings.modal.plcDiagnostics.protocolLog',
            'Live Fieldbus Protocol Log'
          )}
        </h3>
        <div
          className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}
        >
          <span className="status-dot"></span>
          {isConnected ? 'Connected' : 'Disconnected'}
        </div>
      </div>

      <div className="log-controls">
        <input
          type="text"
          className="log-filter-input"
          placeholder={t('settings.modal.plcDiagnostics.filter', 'Filter...')}
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
        <button
          className={`log-control-btn ${isPaused ? 'paused' : ''}`}
          onClick={handlePause}
          title={isPaused ? 'Resume' : 'Pause'}
        >
          {isPaused ? 'Resume' : 'Pause'}
        </button>
        <button
          className="log-control-btn"
          onClick={handleClear}
          title={t('settings.modal.plcDiagnostics.clear', 'Clear Log')}
        >
          🗑
        </button>
      </div>
      <div className="log-content" ref={logContainerRef}>
        {filteredEvents.length === 0 ? (
          <div className="log-empty">
            <p>
              {t(
                'settings.modal.plcDiagnostics.noEvents',
                'No traffic events yet...'
              )}
            </p>
          </div>
        ) : (
          filteredEvents.map((event, index) => (
            <div key={index} className="log-entry">
              <span className="log-timestamp">
                {new Date(event.timestamp).toLocaleTimeString()}
              </span>
              <span
                className="log-direction"
                style={{ color: getEventColor(event.direction) }}
              >
                [{event.direction}]
              </span>
              <span className="log-signal">{event.signalName}</span>
              <span className="log-value">
                {typeof event.value === 'boolean'
                  ? event.value
                    ? 'TRUE'
                    : 'FALSE'
                  : String(event.value)}
              </span>
              {event.error && <span className="log-error">{event.error}</span>}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
