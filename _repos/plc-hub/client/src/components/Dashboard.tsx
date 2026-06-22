import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FaWaveSquare, FaTriangleExclamation } from 'react-icons/fa6';
import { HubStatus, injectSignal, overrideSignal, fetchOverrides, Override } from '../api/hub';

interface DashboardProps {
    status: HubStatus | null;
}

export function Dashboard({ status }: DashboardProps) {
    const systemState = status?.signalMapper.systemState ?? 'DISCONNECTED';
    const heartbeat = status?.heartbeat.currentValue ?? 0;
    const isConnected = status !== null;
    const processingTime = status?.signalMapper.lastResult?.totalProcessingTime ?? 0;

    const queryClient = useQueryClient();
    const [triggerHigh, setTriggerHigh] = useState(false);

    // Job Data state
    const [serialNumber, setSerialNumber] = useState('');
    const [batchId, setBatchId] = useState('');
    const [modelId, setModelId] = useState('');

    // Override state
    const [overrides, setOverrides] = useState<Override[]>([]);
    const [selectedWarning, setSelectedWarning] = useState('AGGREGATION_TIMEOUT');
    // const [captureCompleteTime, setCaptureCompleteTime] = useState<number | null>(null);
    // const [timeAgo, setTimeAgo] = useState<string>('');

    // Predefined warning options
    const warningOptions = ['AGGREGATION_TIMEOUT', 'FORCE_COMPLETE'];

    // // Update time ago display
    // useEffect(() => {
    //     if (!captureCompleteTime) {
    //         setTimeAgo('');
    //         return;
    //     }
    //
    //     const updateTimeAgo = () => {
    //         const diff = Date.now() - captureCompleteTime;
    //         if (diff < 1000) {
    //             setTimeAgo(`${diff}ms ago`);
    //         } else if (diff < 60000) {
    //             setTimeAgo(`${Math.floor(diff / 1000)}s ago`);
    //         } else {
    //             setTimeAgo(`${Math.floor(diff / 60000)}m ago`);
    //         }
    //     };
    //
    //     updateTimeAgo();
    //     const interval = setInterval(updateTimeAgo, 100);
    //     return () => clearInterval(interval);
    // }, [captureCompleteTime]);

    const refetchStatus = () => queryClient.invalidateQueries({ queryKey: ['hub-status'] });

    // Fetch overrides on mount and after changes
    const refreshOverrides = async () => {
        const data = await fetchOverrides();
        setOverrides(data);
    };

    useEffect(() => {
        refreshOverrides();
    }, []);

    // Check if a path has an active override
    const hasOverride = (path: string) => overrides.some(o => o.path === path && o.active);
    const getOverrideValue = (path: string) => overrides.find(o => o.path === path)?.value;

    const handleTriggerLow = async () => {
        await injectSignal('control.trigger', false);
        setTriggerHigh(false);
        refetchStatus();
    };
    const handleTriggerHigh = async () => {
        await injectSignal('control.trigger', true);
        setTriggerHigh(true);
        refetchStatus();
    };
    const handleTriggerPulse = async () => {
        await injectSignal('control.trigger', true);
        setTriggerHigh(true);
        refetchStatus();
        setTimeout(async () => {
            await injectSignal('control.trigger', false);
            setTriggerHigh(false);
            refetchStatus();
        }, 200);
    };

    // Reset handlers
    const [resetHigh, setResetHigh] = useState(false);
    const handleResetLow = async () => {
        await injectSignal('control.reset', false);
        setResetHigh(false);
        refetchStatus();
    };
    const handleResetHigh = async () => {
        await injectSignal('control.reset', true);
        setResetHigh(true);
        refetchStatus();
    };

    // Job Data handlers
    const handleSetSerialNumber = async () => {
        if (serialNumber.trim()) {
            await injectSignal('job.traceabilityId', serialNumber.trim());
        }
    };
    const handleSetBatchId = async () => {
        if (batchId.trim()) {
            await injectSignal('job.batchId', batchId.trim());
        }
    };
    const handleSetModelId = async () => {
        if (modelId.trim()) {
            await injectSignal('job.recipeId', modelId.trim());
        }
    };

    // Override handlers
    // const handleToggleCaptureComplete = async () => {
    //     const isCurrentlyForced = hasOverride('inspection.captureComplete');
    //     await overrideSignal('inspection.captureComplete', true, !isCurrentlyForced);
    //     if (!isCurrentlyForced) {
    //         setCaptureCompleteTime(Date.now());
    //     } else {
    //         setCaptureCompleteTime(null);
    //     }
    //     await refreshOverrides();
    //     refetchStatus();
    // };

    const handleForceWarning = async () => {
        await overrideSignal('system.warnings', [selectedWarning], true);
        await refreshOverrides();
        refetchStatus();
    };

    const handleReleaseWarnings = async () => {
        await overrideSignal('system.warnings', [], false);
        await refreshOverrides();
        refetchStatus();
    };

    // Result.Overall_State handlers
    const handleOverallStateAuto = async () => {
        await overrideSignal('result.overallState', '', false);
        await refreshOverrides();
        refetchStatus();
    };
    const handleOverallStateOK = async () => {
        await overrideSignal('result.overallState', 'OK', true);
        await refreshOverrides();
        refetchStatus();
    };
    const handleOverallStateNOK = async () => {
        await overrideSignal('result.overallState', 'NOK', true);
        await refreshOverrides();
        refetchStatus();
    };

    return (
        <div className="main-grid">
            {/* Inbound Column */}
            <div className="column">
                <div className="column-header">Inbound (PLC &rarr; Hub)</div>
                <div className="scroll-area">
                    {/* Controls */}
                    <div className="group-label">Controls</div>

                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">Control.Trigger</div>
                            <div className={`lamp-indicator${triggerHigh ? ' active' : ''}`} />
                        </div>
                        <div className="control-row">
                            <button className="btn" style={{ flex: 1 }} onClick={handleTriggerLow}>
                                Low
                            </button>
                            <button
                                className="btn btn-primary"
                                style={{ flex: 1 }}
                                onClick={handleTriggerHigh}
                            >
                                High
                            </button>
                            <button className="btn btn-primary" onClick={handleTriggerPulse}>
                                <FaWaveSquare /> Pulse
                            </button>
                        </div>
                    </div>

                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">Control.Reset_Ack</div>
                            <div className={`lamp-indicator${resetHigh ? ' active' : ''}`} />
                        </div>
                        <div className="control-row">
                            <button className="btn" style={{ flex: 1 }} onClick={handleResetLow}>
                                Low
                            </button>
                            <button
                                className="btn btn-primary"
                                style={{ flex: 1 }}
                                onClick={handleResetHigh}
                            >
                                High
                            </button>
                        </div>
                    </div>

                    <div className="group-label">Job Data</div>

                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">Job.Active_Component_ID</div>
                            <div className="signal-meta">String</div>
                        </div>
                        <div className="control-row">
                            <input
                                type="text"
                                className="ctrl-input"
                                placeholder="COMP-001"
                                value={serialNumber}
                                onChange={e => setSerialNumber(e.target.value)}
                            />
                            <button className="btn btn-primary" onClick={handleSetSerialNumber}>
                                Set
                            </button>
                        </div>
                    </div>

                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">Job.Batch_ID</div>
                            <div className="signal-meta">String</div>
                        </div>
                        <div className="control-row">
                            <input
                                type="text"
                                className="ctrl-input"
                                placeholder="LOT-2025-A"
                                value={batchId}
                                onChange={e => setBatchId(e.target.value)}
                            />
                            <button className="btn btn-primary" onClick={handleSetBatchId}>
                                Set
                            </button>
                        </div>
                    </div>

                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">Job.Recipe_ID</div>
                            <div className="signal-meta">String</div>
                        </div>
                        <div className="control-row">
                            <input
                                type="text"
                                className="ctrl-input"
                                placeholder="1"
                                value={modelId}
                                onChange={e => setModelId(e.target.value)}
                            />
                            <button className="btn btn-primary" onClick={handleSetModelId}>
                                Set
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Outbound Column */}
            <div className="column">
                <div className="column-header">Outbound (Hub &rarr; PLC)</div>
                <div className="scroll-area">
                    {/* System Status */}
                    <div className="group-label">System Status</div>

                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">System.State</div>
                            <div className="signal-meta">Enum</div>
                        </div>
                        <div className="control-row">
                            <div
                                className="value-display"
                                style={{
                                    color: isConnected
                                        ? 'var(--accent-primary)'
                                        : 'var(--text-secondary)',
                                }}
                            >
                                {systemState}
                            </div>
                            {/* <button className="btn btn-force" style={{ marginLeft: 'auto' }}>
                                Override
                            </button> */}
                        </div>
                    </div>

                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">System.Heartbeat</div>
                            <div className="signal-meta">Int (0-255)</div>
                        </div>
                        <div className="control-row">
                            <div
                                className="mono-value"
                                style={{
                                    color: isConnected
                                        ? 'var(--status-ok)'
                                        : 'var(--text-secondary)',
                                }}
                            >
                                {heartbeat}
                            </div>
                            {/* <button className="btn btn-force" style={{ marginLeft: 'auto' }}>
                                <FaHand /> Freeze
                            </button> */}
                        </div>
                    </div>

                    {/* TODO: Uncomment in later stages
                    <div
                        className={`signal-block${hasOverride('inspection.captureComplete') ? ' forced' : ''}`}
                    >
                        <div className="signal-header">
                            <div className="signal-name">Inspection.Capture_Complete</div>
                            <div
                                className={`lamp-indicator${hasOverride('inspection.captureComplete') ? ' active' : ''}`}
                            />
                        </div>
                        <div className="control-row">
                            {timeAgo && (
                                <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                                    Pulse sent {timeAgo}
                                </span>
                            )}
                            <button
                                className={`btn ${hasOverride('inspection.captureComplete') ? 'btn-force-active' : 'btn-force'}`}
                                style={{ marginLeft: 'auto' }}
                                onClick={handleToggleCaptureComplete}
                            >
                                {hasOverride('inspection.captureComplete')
                                    ? 'Release'
                                    : 'Force High'}
                            </button>
                        </div>
                    </div>
                    */}

                    <div
                        className={`signal-block${hasOverride('system.warnings') ? ' forced' : ''}`}
                    >
                        <div className="signal-header">
                            <div className="signal-name">System.Warnings</div>
                            <div className="signal-meta">List</div>
                        </div>
                        {hasOverride('system.warnings') &&
                            (getOverrideValue('system.warnings') as string[])?.length > 0 && (
                                <div className="warning-alert">
                                    <FaTriangleExclamation />{' '}
                                    {(getOverrideValue('system.warnings') as string[]).join(', ')}
                                </div>
                            )}
                        {!hasOverride('system.warnings') && (
                            <div className="control-row">
                                <select
                                    className="ctrl-input"
                                    value={selectedWarning}
                                    onChange={e => setSelectedWarning(e.target.value)}
                                    style={{ flex: 1 }}
                                >
                                    {warningOptions.map(opt => (
                                        <option key={opt} value={opt}>
                                            {opt}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div className="control-row">
                            <button
                                className={`btn ${hasOverride('system.warnings') ? 'btn-force-active' : 'btn-force'}`}
                                style={{ width: '100%' }}
                                onClick={
                                    hasOverride('system.warnings')
                                        ? handleReleaseWarnings
                                        : handleForceWarning
                                }
                            >
                                Clear / Inject
                            </button>
                        </div>
                    </div>

                    {/* TODO: Uncomment in later stages
                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">System.Device_Health</div>
                            <div className="signal-meta">Bitmask</div>
                        </div>
                        <div
                            className="control-row"
                            style={{ fontSize: 10, color: 'var(--text-secondary)' }}
                        >
                            <span>
                                Cam1: <span style={{ color: 'var(--status-ok)' }}>OK</span>
                            </span>{' '}
                            |{' '}
                            <span>
                                Cam2: <span style={{ color: 'var(--status-ok)' }}>OK</span>
                            </span>{' '}
                            |{' '}
                            <span>
                                PLC: <span style={{ color: 'var(--status-ok)' }}>OK</span>
                            </span>
                        </div>
                    </div>
                    */}

                    <div className="group-label">Inspection Results</div>

                    <div
                        className={`signal-block${hasOverride('result.overallState') ? ' forced' : ''}`}
                    >
                        <div className="signal-header">
                            <div className="signal-name">Result.Overall_State</div>
                            {hasOverride('result.overallState') && (
                                <span className="forced-label">
                                    FORCED: {getOverrideValue('result.overallState') as string}
                                </span>
                            )}
                        </div>
                        <div className="control-row">
                            <button
                                className={`btn${!hasOverride('result.overallState') ? ' btn-primary' : ''}`}
                                onClick={handleOverallStateAuto}
                            >
                                Auto: {status?.signalMapper.lastResult?.overallState || 'Unknown'}
                            </button>
                            <button
                                className={`btn${hasOverride('result.overallState') && getOverrideValue('result.overallState') === 'OK' ? ' btn-force-active' : ' btn-force'}`}
                                onClick={handleOverallStateOK}
                            >
                                OK
                            </button>
                            <button
                                className={`btn${hasOverride('result.overallState') && getOverrideValue('result.overallState') === 'NOK' ? ' btn-force-active' : ' btn-force'}`}
                                onClick={handleOverallStateNOK}
                            >
                                NOK
                            </button>
                        </div>
                    </div>

                    <div className="signal-block">
                        <div className="signal-header">
                            <div className="signal-name">Result.Processing_Time</div>
                            <span className="mono-value" style={{ color: 'var(--accent-primary)' }}>
                                {processingTime} ms
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
