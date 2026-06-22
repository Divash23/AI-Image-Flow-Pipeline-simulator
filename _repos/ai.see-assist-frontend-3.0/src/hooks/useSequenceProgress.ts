import { useState, useEffect } from 'react';
import { useSocket } from './useSocket';

/**
 * Sequence progress state interface
 */
export interface SequenceProgressState {
  isRunning: boolean;
  progress: number; // 0-100
  currentStep: number;
  totalSteps: number;
  sequenceName: string | null;
  sequenceUid: string | null;
}

/**
 * Event DTOs matching backend
 */
interface SequenceStartedEvent {
  sequenceName: string;
  sequenceUid: string;
  totalSteps: number;
  currentStep: number;
  timestamp: number;
}

interface SequenceProgressEvent {
  sequenceName: string;
  sequenceUid: string;
  totalSteps: number;
  currentStep: number;
  progress: number;
  timestamp: number;
}

interface SequenceFinishedEvent {
  sequenceName: string;
  sequenceUid: string;
  totalSteps: number;
  completedSteps: number;
  timestamp: number;
}

interface SequenceStoppedEvent {
  sequenceName: string;
  sequenceUid: string;
  totalSteps: number;
  stoppedAtStep: number;
  timestamp: number;
}

/**
 * Hook to track sequence execution progress
 * Subscribes to sequence events from backend via WebSocket
 */
export const useSequenceProgress = (): SequenceProgressState => {
  const { subscribe, isConnected } = useSocket();

  const [state, setState] = useState<SequenceProgressState>({
    isRunning: false,
    progress: 0,
    currentStep: 0,
    totalSteps: 0,
    sequenceName: null,
    sequenceUid: null,
  });

  useEffect(() => {
    // Only subscribe when socket is connected
    if (!isConnected) {
      console.log('[SequenceProgress] Waiting for socket connection...');
      return;
    }

    console.log(
      '[SequenceProgress] Socket connected, subscribing to events...'
    );

    const subscriptions = [
      {
        event: 'sequence:started',
        handler: (data: unknown) => {
          const event = data as SequenceStartedEvent;
          console.log('[SequenceProgress] Sequence started:', event);
          setState({
            isRunning: true,
            progress: 0,
            currentStep: 0,
            totalSteps: event.totalSteps,
            sequenceName: event.sequenceName,
            sequenceUid: event.sequenceUid,
          });
        },
      },
      {
        event: 'sequence:progress',
        handler: (data: unknown) => {
          const event = data as SequenceProgressEvent;
          console.log('[SequenceProgress] Progress update:', event);
          setState(prev => ({
            ...prev,
            progress: event.progress,
            currentStep: event.currentStep,
            totalSteps: event.totalSteps,
          }));
        },
      },
      {
        event: 'sequence:finished',
        handler: (data: unknown) => {
          const event = data as SequenceFinishedEvent;
          console.log('[SequenceProgress] Sequence finished:', event);
          setState(prev => ({
            ...prev,
            isRunning: false,
            progress: 100,
            currentStep: event.totalSteps,
          }));

          // Reset after 2 seconds to clear the UI
          setTimeout(() => {
            setState({
              isRunning: false,
              progress: 0,
              currentStep: 0,
              totalSteps: 0,
              sequenceName: null,
              sequenceUid: null,
            });
          }, 2000);
        },
      },
      {
        event: 'sequence:stopped',
        handler: (data: unknown) => {
          const event = data as SequenceStoppedEvent;
          console.log('[SequenceProgress] Sequence stopped:', event);
          // Immediately reset state when stopped
          setState({
            isRunning: false,
            progress: 0,
            currentStep: 0,
            totalSteps: 0,
            sequenceName: null,
            sequenceUid: null,
          });
        },
      },
    ];

    const unsubscribe = subscribe(subscriptions);

    // Cleanup subscriptions on unmount
    return () => {
      unsubscribe();
    };
  }, [subscribe, isConnected]);

  return state;
};
