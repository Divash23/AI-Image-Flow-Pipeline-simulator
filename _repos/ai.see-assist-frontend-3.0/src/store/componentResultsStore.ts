import { create } from 'zustand';
import { ComponentResultData } from '../types/componentResult.interface';
import { getComponents, getNextComponent } from '../queries/components.query';
import {
  InspectionCompleteEventDto,
  InspectionProgressEventDto,
  InspectionStartEventDto,
  ImageReadyEventDto,
} from '../types/events.interface';
import { Subject, BehaviorSubject, Subscription } from 'rxjs';
import { useSocketStore } from './socketStore';
import {
  InspectionStartEvent,
  InspectionProgressEvent,
  InspectionCompleteEvent,
  InspectionStatusData,
} from '../hooks/useInspectionStatus';

// Event names
const INSPECTION_START = 'inspection:start';
const INSPECTION_PROGRESS = 'inspection:progress';
const INSPECTION_COMPLETE = 'inspection:complete';
const IMAGE_READY = 'image:ready';

// Subjects for inspection events
const inspectionStartSubject = new Subject<InspectionStartEvent>();
const inspectionProgressSubject = new Subject<InspectionProgressEvent>();
const inspectionCompleteSubject = new Subject<InspectionCompleteEvent>();
const inspectionStatusSubject = new BehaviorSubject<
  Record<string, InspectionStatusData>
>({});
const imageReadySubject = new Subject<ImageReadyEventDto>();

// Export subjects for external subscriptions (e.g., animations)
export {
  inspectionStartSubject,
  inspectionProgressSubject,
  inspectionCompleteSubject,
  inspectionStatusSubject,
  imageReadySubject,
};

// Helper functions to emit events to RxJS subjects
const emitInspectionStart = (event: InspectionStartEventDto) => {
  // Get current filters
  const currentFilters = useComponentResultsStore.getState().filters;

  // If capture ID filters are active, skip this event
  if (currentFilters.captureIds && currentFilters.captureIds.length > 0) {
    return;
  }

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
    sequenceName: event.sequenceName,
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
  const currentFilters = useComponentResultsStore.getState().filters;

  // If capture ID filters are active, skip this event
  if (currentFilters.captureIds && currentFilters.captureIds.length > 0) {
    console.log(
      '[Socket] Inspection Progress skipped due to active filters:',
      event.componentId
    );
    return;
  }

  if (currentFilters.defectTypes && currentFilters.defectTypes.length > 0) {
    console.log(
      '[Socket] Inspection Progress skipped due to active defectTypes filters:',
      event.componentId
    );
    return;
  }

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
  // Get current filters
  const currentFilters = useComponentResultsStore.getState().filters;

  // If capture ID filters are active, check if any of the predictedImageResults have matching captureIds
  if (currentFilters.captureIds && currentFilters.captureIds.length > 0) {
    // Check if any of the predictedImageResults match the filter
    const hasMatchingCaptureId = event.predictedImageResults?.some(
      result =>
        result.image?.captureId &&
        currentFilters.captureIds?.includes(result.image.captureId)
    );

    // If no matching captureIds, skip this event
    if (!hasMatchingCaptureId) {
      console.log(
        '[Socket] Inspection Complete skipped due to no matching capture IDs:',
        event.componentId
      );
      return;
    }
  }

  // If defect type filters are active, check if any of the predictedImageResults have matching defect types
  if (currentFilters.defectTypes && currentFilters.defectTypes.length > 0) {
    const hasMatchingDefectType = event.predictedImageResults?.some(result =>
      result.imageResultLabels?.some(item =>
        currentFilters.defectTypes?.includes(item.label)
      )
    );

    if (!hasMatchingDefectType) {
      console.log(
        '[Socket] Inspection Complete skipped due to no matching defect types:',
        event.componentId
      );
      return;
    }
  }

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

interface ComponentFilters {
  limit?: number;
  offset?: number;
  captureIds?: string[];
  componentIds?: string[];
  defectTypes?: string[];
  resultCode?: number;
  startDate?: string;
  endDate?: string;
  sort?:
    | 'updatedAt'
    | 'componentId'
    | 'aiDefectCount'
    | 'manualDefectCount'
    | 'status'
    | 'statusNOK'
    | 'statusFN'
    | 'statusFP'
    | 'statusOK';
  order?: 'asc' | 'desc';
  aiDefect?: 'all' | 'defect' | 'no-defect';
  annotation?: 'all' | 'annotated' | 'not-annotated';
  aiVsHuman?: 'all' | 'mismatch' | 'agreement';
}

const DEFAULT_FILTERS: ComponentFilters = {
  limit: 25,
  offset: 0,
  captureIds: [],
  componentIds: [],
  defectTypes: [],
  resultCode: undefined,
  startDate: undefined,
  endDate: undefined,
  sort: 'updatedAt',
  order: 'desc',
};

interface ComponentResultsState {
  // State
  componentResults: ComponentResultData[];
  currentComponentResult: ComponentResultData | null;
  isLoading: boolean;
  isLoadingMore: boolean; // Loading more items (pagination)
  isError: boolean;
  filters: ComponentFilters;
  statusByComponentId: Record<string, InspectionStatusData>;
  hasMore: boolean; // Whether there are more components to load
  totalCount: number; // Total count of components matching filters
  previousPageLastComponentId: string | null;

  // Auto-jump to newest feature
  autoJumpToNewest: boolean; // Toggle for auto-jump feature
  lastUserInteractionTime: number; // Timestamp of last canvas interaction (wheel, mouse down)

  // Actions
  fetchComponentResults: () => Promise<void>;
  fetchMoreComponents: () => Promise<void>; // Load next page
  setCurrentComponentResult: (component: ComponentResultData) => void;
  setFilters: (filters: ComponentFilters) => void;
  updateComponentResult: (updatedComponentResult: ComponentResultData) => void;
  reset: () => void;

  // Auto-jump actions
  setAutoJumpToNewest: (enabled: boolean) => void;
  updateLastUserInteraction: () => void;

  // Internal actions (not meant to be called directly)
  _handleInspectionStart: (event: InspectionStartEvent) => void;
  _handleInspectionProgress: (event: InspectionProgressEvent) => void;
  _handleInspectionComplete: (event: InspectionCompleteEvent) => void;

  selectComponentAndFetchDetails: (componentId: string) => Promise<boolean>;
}

let subscriptions: Subscription[] = [];

const AUTO_JUMP_STORAGE_KEY = 'aisee-assist-auto-jump';

// Helper to load auto-jump setting from localStorage
const loadAutoJumpFromStorage = (): boolean => {
  try {
    const stored = localStorage.getItem(AUTO_JUMP_STORAGE_KEY);
    return stored ? JSON.parse(stored) : true;
  } catch {
    return true;
  }
};

// Helper to save auto-jump setting to localStorage
const saveAutoJumpToStorage = (enabled: boolean) => {
  try {
    localStorage.setItem(AUTO_JUMP_STORAGE_KEY, JSON.stringify(enabled));
  } catch {
    // Ignore storage errors
  }
};

export const useComponentResultsStore = create<ComponentResultsState>()((
  set,
  get
) => {
  // Set up RxJS subscriptions
  if (subscriptions.length === 0) {
    subscriptions = [
      inspectionStartSubject.subscribe(event => {
        get()._handleInspectionStart(event);
      }),

      inspectionProgressSubject.subscribe(event => {
        get()._handleInspectionProgress(event);
      }),

      inspectionCompleteSubject.subscribe(event => {
        get()._handleInspectionComplete(event);
      }),

      inspectionStatusSubject.subscribe(statusByComponentId => {
        set({ statusByComponentId });
      }),
    ];
  }

  return {
    // Initial state
    componentResults: [],
    currentComponentResult: null,
    isLoading: false,
    isLoadingMore: false,
    isError: false,
    filters: DEFAULT_FILTERS,
    statusByComponentId: {},
    hasMore: true,
    totalCount: 0,
    previousPageLastComponentId: null,

    // Auto-jump state (default: false - user opts in, load from localStorage)
    autoJumpToNewest: loadAutoJumpFromStorage(),
    lastUserInteractionTime: 0,

    // Actions
    fetchComponentResults: async () => {
      set({ isLoading: true });
      try {
        const response = await getComponents(get().filters);

        // Get the results
        const results = response.results;

        set({
          componentResults: results,
          isLoading: false,
          isError: false,
          hasMore: response.hasMore,
          totalCount: response.totalCount,
        });

        // If we have components, select the first one (latest) and fetch
        // full details so the history table shows defects immediately.
        if (results.length > 0) {
          get().selectComponentAndFetchDetails(results[0].componentId);
        }
      } catch (error) {
        console.error('Error fetching component results:', error);
        set({ isLoading: false, isError: true, componentResults: [] });
      }
    },

    fetchMoreComponents: async () => {
      const { hasMore, isLoadingMore, isLoading, filters, componentResults } =
        get();

      // Don't fetch if already loading or no more data
      if (isLoadingMore || isLoading || !hasMore) {
        return;
      }

      set({ isLoadingMore: true });

      try {
        // Calculate new offset based on current results
        const newOffset = componentResults.length;
        const response = await getComponents({
          ...filters,
          offset: newOffset,
        });

        const newResults = response.results;

        set({
          componentResults: [...componentResults, ...newResults],
          isLoadingMore: false,
          hasMore: response.hasMore,
          totalCount: response.totalCount,
          // Update filters to reflect current offset
          filters: { ...filters, offset: newOffset },
        });
      } catch (error) {
        console.error('Error fetching more components:', error);
        set({ isLoadingMore: false });
      }
    },

    reset: () => {
      set({
        componentResults: [],
        currentComponentResult: null,
        isLoading: false,
        isLoadingMore: false,
        isError: false,
        filters: DEFAULT_FILTERS,
        hasMore: true,
        totalCount: 0,
        previousPageLastComponentId: null,
      });
    },

    setCurrentComponentResult: component => {
      set({
        currentComponentResult: component,
      });
    },

    // Auto-jump actions
    setAutoJumpToNewest: enabled => {
      set({ autoJumpToNewest: enabled });
      saveAutoJumpToStorage(enabled);
    },

    updateLastUserInteraction: () => {
      set({ lastUserInteractionTime: Date.now() });
    },

    selectComponentAndFetchDetails: async componentId => {
      const { componentResults } = get();
      const existingComponent = componentResults.find(
        comp => comp.componentId === componentId
      );

      // Optimistic: show whatever we already have immediately for fast UI response
      if (existingComponent) {
        get().setCurrentComponentResult(existingComponent);
      }

      // Always fetch full details so predictedImageResults/manualImageResults
      // are fully populated — this keeps the history table defect columns
      // up-to-date without a page reload.
      try {
        // Use getComponents with componentIds filter to get the correct
        // structure including predictedImageResults (getComponent returns
        // a different entity structure without predictedImageResults)
        const response = await getComponents({
          componentIds: [componentId],
          limit: 1,
        });
        const component = response.results?.[0];
        if (component) {
          if (existingComponent) {
            get().updateComponentResult(component);
          } else {
            get().setCurrentComponentResult(component);
          }
          return true;
        }
      } catch (error) {
        console.error('Error fetching component details:', error);
        return existingComponent !== undefined;
      }

      return existingComponent !== undefined;
    },

    setFilters: filters => {
      const prevFilters = get().filters;

      // Check if any filter has changed (excluding pagination)
      const hasFilterChanged =
        JSON.stringify(filters.captureIds) !==
          JSON.stringify(prevFilters.captureIds) ||
        JSON.stringify(filters.componentIds) !==
          JSON.stringify(prevFilters.componentIds) ||
        JSON.stringify(filters.defectTypes) !==
          JSON.stringify(prevFilters.defectTypes) ||
        filters.resultCode !== prevFilters.resultCode ||
        filters.startDate !== prevFilters.startDate ||
        filters.endDate !== prevFilters.endDate ||
        filters.aiDefect !== prevFilters.aiDefect ||
        filters.annotation !== prevFilters.annotation ||
        filters.aiVsHuman !== prevFilters.aiVsHuman ||
        filters.sort !== prevFilters.sort ||
        filters.order !== prevFilters.order;

      // Reset offset to 0 when any filter changes
      const shouldResetOffset =
        hasFilterChanged && filters.offset === undefined;

      const updatedFilters = {
        ...prevFilters,
        ...filters,
        offset: shouldResetOffset ? 0 : filters.offset ?? prevFilters.offset,
      };

      set({ filters: updatedFilters });

      get().fetchComponentResults();
    },

    updateComponentResult: updatedComponentResult => {
      set(state => {
        // Update the component in the results array
        const updatedResults = state.componentResults.map(component =>
          component.componentId === updatedComponentResult.componentId
            ? updatedComponentResult
            : component
        );

        return {
          componentResults: updatedResults,
          // If this is the currently selected component, update it too
          currentComponentResult:
            state.currentComponentResult?.componentId ===
            updatedComponentResult.componentId
              ? updatedComponentResult
              : state.currentComponentResult,
        };
      });
    },

    // Internal handlers for inspection events
    _handleInspectionStart: event => {
      const { component } = event;
      set(state => {
        const pageSize = state.filters.limit || 25;
        const existingIndex = state.componentResults.findIndex(
          comp => comp.componentId === component.componentId
        );
        if (existingIndex >= 0) {
          return {};
        }
        const updatedResults = [component, ...state.componentResults];
        if (updatedResults.length > pageSize) {
          updatedResults.length = pageSize;
        }
        const isFirstComponent = state.componentResults.length === 0;
        const timeSinceInteraction = Date.now() - state.lastUserInteractionTime;
        const INTERACTION_COOLDOWN_MS = 10000;
        const shouldAutoJump =
          isFirstComponent ||
          (state.autoJumpToNewest &&
            timeSinceInteraction > INTERACTION_COOLDOWN_MS);
        if (shouldAutoJump) {
          setTimeout(() => {
            get().setCurrentComponentResult(component);
            // Fetch full details immediately to populate predictedImageResults
            get().selectComponentAndFetchDetails(component.componentId);
          }, 0);
        }
        return {
          componentResults: updatedResults,
          totalCount: state.totalCount + 1,
          currentComponentResult: shouldAutoJump
            ? component
            : state.currentComponentResult,
        };
      });
    },

    _handleInspectionProgress: event => {
      const { componentId, processedImages } = event;

      set(state => {
        // Check if component already exists
        const exists = state.componentResults.some(
          comp => comp.componentId === componentId
        );

        if (!exists) {
          // Not in our current results, so no update needed
          return { totalCount: state.totalCount };
        }

        // Update the component with progress information
        const updatedResults = state.componentResults.map(comp => {
          if (comp.componentId === componentId) {
            return {
              ...comp,
              processedImages,
              updatedAt: new Date().toISOString(),
            };
          }
          return comp;
        });

        return {
          componentResults: updatedResults,
          totalCount: state.totalCount,
        };
      });
    },

    _handleInspectionComplete: async event => {
      const { component } = event;
      const { filters, componentResults } = get();

      try {
        // Handle empty state - if no components exist yet, use the incoming component directly
        const currentOffset = filters.offset || 0;
        let nextComponent: ComponentResultData;

        if (componentResults.length === 0) {
          // First component ever - use the incoming component directly
          nextComponent = component;
        } else if (currentOffset > 0) {
          // Paginated view - fetch the next component
          const firstComponent = componentResults[0].componentId;
          nextComponent = await getNextComponent(firstComponent, filters);
        } else {
          // Default case - use incoming component
          nextComponent = component;
        }

        set(state => {
          const pageSize = state.filters.limit || 25;
          const existingIndex = state.componentResults.findIndex(
            comp => comp.componentId === nextComponent.componentId
          );

          let updatedResults;
          if (existingIndex >= 0) {
            // Update existing component — preserve sequenceName from temporary component if not in complete event
            updatedResults = state.componentResults.map(comp =>
              comp.componentId === nextComponent.componentId
                ? {
                    ...nextComponent,
                    sequenceName:
                      nextComponent.sequenceName || comp.sequenceName,
                  }
                : comp
            );
          } else {
            // Add new component at the start and maintain page size
            updatedResults = [nextComponent, ...state.componentResults];
            if (updatedResults.length > pageSize) {
              updatedResults.length = pageSize;
            }
          }

          // Determine if we should auto-jump to the newest component
          const isFirstComponent = state.componentResults.length === 0;
          const timeSinceInteraction =
            Date.now() - state.lastUserInteractionTime;
          const INTERACTION_COOLDOWN_MS = 10000; // 10 seconds

          // Auto-jump if:
          // 1. This is the first component ever (always auto-select), OR
          // 2. Auto-jump is enabled AND enough time has passed since last interaction
          const shouldAutoJump =
            isFirstComponent ||
            (state.autoJumpToNewest &&
              timeSinceInteraction > INTERACTION_COOLDOWN_MS);

          // If this is the currently selected component, update it too
          const isViewingThisComponent =
            state.currentComponentResult?.componentId ===
            nextComponent.componentId;

          if (shouldAutoJump || isViewingThisComponent) {
            setTimeout(() => {
              get().setCurrentComponentResult(nextComponent);
              // Fetch full details to load all predictedImageResults
              get().selectComponentAndFetchDetails(nextComponent.componentId);
            }, 0);
          }

          return {
            componentResults: updatedResults,
            currentComponentResult:
              isViewingThisComponent || shouldAutoJump
                ? nextComponent
                : state.currentComponentResult,
            totalCount: state.totalCount + (existingIndex >= 0 ? 0 : 1),
          };
        });
      } catch (error) {
        console.error('Error updating component data:', error);
        set(state => ({
          totalCount: state.totalCount + 1,
        }));
      }
    },
  };
});

// Initialize the store by fetching component results
// Delay initialization to allow persist middleware to fully initialize
setTimeout(() => {
  // Check if URL has filter parameters
  const urlParams = new URLSearchParams(window.location.search);
  const hasUrlFilters =
    urlParams.has('status') ||
    urlParams.has('dateFrom') ||
    urlParams.has('dateTo') ||
    urlParams.has('component') ||
    urlParams.has('defectTypes') ||
    urlParams.has('aiDefect') ||
    urlParams.has('annotation') ||
    urlParams.has('aiVsHuman');

  // Only auto-fetch if there are NO URL filters
  // (HistoryDrawer will handle the fetch with URL filters)
  if (!hasUrlFilters) {
    const state = useComponentResultsStore.getState();
    if (state.fetchComponentResults) {
      state.fetchComponentResults();
    }
  }
}, 0);

// Socket subscription management for shared socket
let socketUnsubscribe: (() => void) | null = null;

export const initComponentResultsSocketSubscriptions = () => {
  // Always cleanup previous subscriptions before re-subscribing
  // This ensures re-subscription works after socket reinitialization
  if (socketUnsubscribe) {
    socketUnsubscribe();
    socketUnsubscribe = null;
  }

  const { subscribe } = useSocketStore.getState();

  socketUnsubscribe = subscribe([
    {
      event: INSPECTION_START,
      handler: (data: unknown) => {
        const event = data as InspectionStartEventDto;
        emitInspectionStart(event);
      },
    },
    {
      event: INSPECTION_PROGRESS,
      handler: (data: unknown) => {
        const event = data as InspectionProgressEventDto;
        console.log('[Socket] Inspection Progress:', event);
        emitInspectionProgress(event);
      },
    },
    {
      event: INSPECTION_COMPLETE,
      handler: (data: unknown) => {
        const event = data as InspectionCompleteEventDto;
        emitInspectionComplete(event);
      },
    },
    {
      event: IMAGE_READY,
      handler: (event: unknown) => {
        const imageEvent = event as ImageReadyEventDto;
        imageReadySubject.next(imageEvent);

        // When the first image arrives for the current component and it has no
        // images yet (added by inspection:start with empty predictedImageResults),
        // fetch full details from REST to populate the camera tiles.
        const state = useComponentResultsStore.getState();
        const current = state.currentComponentResult;
        const timeSinceInteraction = Date.now() - state.lastUserInteractionTime;
        const shouldAutoJump = !state.isLoading && timeSinceInteraction > 10000;

        if (current?.componentId === imageEvent.componentId) {
          // Add captureId directly to predictedImageResults from socket event
          // This gives real-time image count updates without REST calls
          const alreadyExists = current.predictedImageResults?.some(
            r => r.image?.captureId === imageEvent.captureId
          );
          if (!alreadyExists) {
            useComponentResultsStore.setState(s => ({
              currentComponentResult: s.currentComponentResult
                ? {
                    ...s.currentComponentResult,
                    predictedImageResults: [
                      ...(s.currentComponentResult.predictedImageResults || []),
                      {
                        id: imageEvent.imageId,
                        inspectionResultId: 0,
                        imageId: imageEvent.imageId,
                        captureDate: new Date().toISOString(),
                        resultCode: 0,
                        createdAt: new Date().toISOString(),
                        imageResultLabels: [],
                        image: {
                          id: imageEvent.imageId,
                          captureId: imageEvent.captureId,
                          componentId: imageEvent.componentId,
                          filename: '',
                          filepath: '',
                          status: 'ready' as const,
                          storageLocation: 'local' as const,
                          azureBlobPath: null,
                          cameraId: '',
                          imageIndex: 0,
                          uploaded: false,
                          createdAt: new Date().toISOString(),
                          captureDate: new Date().toISOString(),
                        },
                      },
                    ],
                  }
                : s.currentComponentResult,
            }));
          }
        } else if (shouldAutoJump) {
          // Different component — auto-jump and fetch (handles missed inspection:start)
          state.selectComponentAndFetchDetails(imageEvent.componentId);
        }
      },
    },
  ]);
};

export const cleanupComponentResultsSocketSubscriptions = () => {
  if (socketUnsubscribe) {
    socketUnsubscribe();
    socketUnsubscribe = null;
  }
};
