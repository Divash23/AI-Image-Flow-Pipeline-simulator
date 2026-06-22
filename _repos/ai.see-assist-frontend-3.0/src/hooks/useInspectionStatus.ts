import { useEffect, useState } from 'react';
import { Subject, BehaviorSubject } from 'rxjs';
import { useSocket } from './useSocket';
import {
  InspectionCompleteEventDto,
  InspectionProgressEventDto,
  InspectionStartEventDto,
} from '../types/events.interface';
import { ComponentResultData } from '../types/componentResult.interface';

// Event names
const INSPECTION_START = 'inspection:start';
const INSPECTION_PROGRESS = 'inspection:progress';
const INSPECTION_COMPLETE = 'inspection:complete';

// Status type for tracking inspection state
export type InspectionStatus = 'started' | 'in_progress' | 'completed';

// Inspection status interface
export interface InspectionStatusData {
  componentId: string;
  status: InspectionStatus;
  processedImages?: number;
  totalImages?: number;
  resultCode?: number;
  timestamp: string;
}

// Subject for tracking inspection status by componentId
const inspectionStatusSubject = new BehaviorSubject<
  Record<string, InspectionStatusData>
>({});

// Start event subject
export interface InspectionStartEvent {
  component: ComponentResultData;
}
const inspectionStartSubject = new Subject<InspectionStartEvent>();

// Progress event subject
export interface InspectionProgressEvent {
  componentId: string;
  processedImages: number;
  timestamp: string;
}
const inspectionProgressSubject = new Subject<InspectionProgressEvent>();

// Complete event subject
export interface InspectionCompleteEvent {
  component: ComponentResultData;
}
const inspectionCompleteSubject = new Subject<InspectionCompleteEvent>();

// Helper function to convert socket events to RxJS events
const emitInspectionStart = (event: InspectionStartEventDto) => {
  const component: ComponentResultData = {
    id: Date.now(), // Temporary ID until we get the real one
    componentId: event.componentId,
    resultCode: 0,
    processedImages: 0,
    totalImages: event.totalImages,
    inspectionCompleted: false,
    createdAt: new Date(event.timestamp).toISOString(),
    updatedAt: new Date(event.timestamp).toISOString(),
    predictedImageResults: [],
    manualImageResults: [],
  };

  // Update inspection status
  const currentStatusData = inspectionStatusSubject.getValue();
  const existingStatus = currentStatusData[event.componentId]?.status;

  // Only set if no existing status or if existing status is not higher priority
  if (
    !existingStatus ||
    !['in_progress', 'completed'].includes(existingStatus)
  ) {
    inspectionStatusSubject.next({
      ...currentStatusData,
      [event.componentId]: {
        componentId: event.componentId,
        status: 'started',
        processedImages: 0,
        totalImages: event.totalImages,
        timestamp: event.timestamp.toString(),
      },
    });
  }

  inspectionStartSubject.next({ component });
};

const emitInspectionProgress = (event: InspectionProgressEventDto) => {
  // Update inspection status
  const currentStatusData = inspectionStatusSubject.getValue();
  const existingStatus = currentStatusData[event.componentId]?.status;

  // Only set if no existing status or if existing status is not completed
  if (!existingStatus || existingStatus !== 'completed') {
    inspectionStatusSubject.next({
      ...currentStatusData,
      [event.componentId]: {
        componentId: event.componentId,
        status: 'in_progress',
        processedImages: event.processedImages,
        totalImages: currentStatusData[event.componentId]?.totalImages,
        timestamp: event.timestamp.toString(),
      },
    });
  }

  inspectionProgressSubject.next({
    componentId: event.componentId,
    processedImages: event.processedImages,
    timestamp: event.timestamp.toString(),
  });
};

const emitInspectionComplete = (event: InspectionCompleteEventDto) => {
  const component: ComponentResultData = {
    id: event.componentId,
    componentId: event.componentId,
    resultCode: event.resultCode || 0,
    processedImages: event.processedImages || 0,
    totalImages: event.totalImages,
    inspectionCompleted: true,
    createdAt: new Date(event.timestamp).toISOString(),
    updatedAt: new Date(event.timestamp).toISOString(),
    predictedImageResults: event.predictedImageResults || [],
    manualImageResults: event.manualImageResults || [],
  };

  // Always update status to completed as it has highest priority
  const currentStatusData = inspectionStatusSubject.getValue();
  inspectionStatusSubject.next({
    ...currentStatusData,
    [event.componentId]: {
      componentId: event.componentId,
      status: 'completed',
      processedImages: event.processedImages,
      totalImages: event.totalImages,
      resultCode: event.resultCode,
      timestamp: event.timestamp.toString(),
    },
  });

  inspectionCompleteSubject.next({ component });
};

// Hook for subscribing to inspection start events
export const useInspectionStartEvents = (
  callback: (event: InspectionStartEvent) => void
) => {
  const { subscribe } = useSocket();

  useEffect(() => {
    // Subscribe to RxJS subject
    const rxSubscription = inspectionStartSubject.subscribe(callback);

    // Subscribe to socket event
    const socketSubscription = subscribe<InspectionStartEventDto>([
      {
        event: INSPECTION_START,
        handler: event => {
          console.log('[Inspection Start]', event);
          emitInspectionStart(event);
        },
      },
    ]);

    // Clean up both subscriptions
    return () => {
      rxSubscription.unsubscribe();
      socketSubscription();
    };
  }, [callback, subscribe]);
};

// Hook for subscribing to inspection progress events
export const useInspectionProgressEvents = (
  callback: (event: InspectionProgressEvent) => void
) => {
  const { subscribe } = useSocket();

  useEffect(() => {
    // Subscribe to RxJS subject
    const rxSubscription = inspectionProgressSubject.subscribe(callback);

    // Subscribe to socket event
    const socketSubscription = subscribe<InspectionProgressEventDto>([
      {
        event: INSPECTION_PROGRESS,
        handler: event => {
          console.log('[Inspection Progress]', event);
          emitInspectionProgress(event);
        },
      },
    ]);

    // Clean up both subscriptions
    return () => {
      rxSubscription.unsubscribe();
      socketSubscription();
    };
  }, [callback, subscribe]);
};

// Hook for subscribing to inspection complete events
export const useInspectionCompleteEvents = (
  callback: (event: InspectionCompleteEvent) => void
) => {
  const { subscribe } = useSocket();

  useEffect(() => {
    // Subscribe to RxJS subject
    const rxSubscription = inspectionCompleteSubject.subscribe(callback);

    // Subscribe to socket event
    const socketSubscription = subscribe<InspectionCompleteEventDto>([
      {
        event: INSPECTION_COMPLETE,
        handler: event => {
          console.log('[Inspection Complete]', event);
          emitInspectionComplete(event);
        },
      },
    ]);

    // Clean up both subscriptions
    return () => {
      rxSubscription.unsubscribe();
      socketSubscription();
    };
  }, [callback, subscribe]);
};

// Hook for retrieving the current inspection status for a component
export const useComponentInspectionStatus = (componentId: string) => {
  const [status, setStatus] = useState<InspectionStatusData | undefined>(
    inspectionStatusSubject.getValue()[componentId]
  );

  useEffect(() => {
    const subscription = inspectionStatusSubject.subscribe(allStatuses => {
      setStatus(allStatuses[componentId]);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [componentId]);

  return status;
};
