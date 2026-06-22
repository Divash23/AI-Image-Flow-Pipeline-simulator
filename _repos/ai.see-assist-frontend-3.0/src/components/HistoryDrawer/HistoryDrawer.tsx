import React, {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useComponentResultsStore } from '../../store/componentResultsStore';
import { ComponentResultData } from '../../types/componentResult.interface';
import { getAIDefects } from '../../utils/getAIDefects';
import {
  getManualDefects,
  hasManualAnnotation,
} from '../../utils/getManualDefects';
import { getClassification } from '../../utils/defineInspectionResult';
import {
  getDefectBackgroundColor,
  getDefectTextColor,
} from '../../utils/defectColors';
import {
  countActiveFilters,
  getDefaultFilterValues,
  DateRangeValue,
} from '../../utils/historyFilters';
import {
  serializeFiltersToUrl,
  deserializeFiltersFromUrl,
} from '../../utils/filterUrlSync';
import FilterPanel from './filters/FilterPanel';
import { useColumnResize } from '../../hooks/useColumnResize';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import './HistoryDrawer.css';

type SortColumn =
  | 'updatedAt'
  | 'componentId'
  | 'aiDefectCount'
  | 'manualDefectCount'
  | 'status'
  | 'statusNOK'
  | 'statusFN'
  | 'statusFP'
  | 'statusOK';

const STATUS_SORT_MODES: SortColumn[] = [
  'statusNOK',
  'statusFN',
  'statusFP',
  'statusOK',
];
const STATUS_SORT_LABELS: Record<string, string> = {
  statusNOK: ' NOK ↑',
  statusFN: ' FN ↑',
  statusFP: ' FP ↑',
  statusOK: ' OK ↑',
};
type SortOrder = 'asc' | 'desc';

interface HistoryDrawerProps {
  isOpen: boolean;
  onToggle: () => void;
  showFilters: boolean;
  onToggleFilters: () => void;
}

// ---------------------------------------------------------------------------
// Helper: middle-truncate a string with … (ellipsis)
// e.g. "COMP-2024-3328" → "COMP…3328"
// ---------------------------------------------------------------------------
function truncateMiddle(text: string, startChars = 4, endChars = 4): string {
  if (text.length <= startChars + endChars + 1) {
    return text;
  }
  return `${text.slice(0, startChars)}\u2026${text.slice(-endChars)}`;
}

// ---------------------------------------------------------------------------
// Helper: end-truncate — show only the last N characters
// e.g. "component-s1_20230601_default_myType" → "…_default_myType"
// ---------------------------------------------------------------------------
function truncateStart(text: string, maxLen = 25): string {
  if (text.length <= maxLen) {
    return text;
  }
  return `\u2026${text.slice(-maxLen)}`;
}

function classifyAiStatus(component: ComponentResultData): 'ok' | 'nok' | '' {
  if (!component) {
    return '';
  }
  const aiDefects = getAIDefects(component);
  return aiDefects.length > 0 ? 'nok' : 'ok';
}

function classifyManualStatus(
  component: ComponentResultData
): 'ok' | 'nok' | '' {
  if (!component || !hasManualAnnotation(component)) {
    return '';
  }
  const manualDefects = getManualDefects(component);
  return manualDefects.length > 0 ? 'nok' : 'ok';
}

function classifyOverallStatus(
  component: ComponentResultData
): 'ok' | 'nok' | 'false-positive' | 'false-negative' | '' {
  const classification = getClassification(component);
  if (classification === 'Defect') {
    return 'nok';
  }
  if (classification === 'No Defect') {
    return 'ok';
  }
  if (classification === 'False Positive') {
    return 'false-positive';
  }
  if (classification === 'False Negative') {
    return 'false-negative';
  }
  return '';
}

function hasStatusDiscrepancy(
  aiStatus: 'ok' | 'nok' | '',
  manualStatus: 'ok' | 'nok' | ''
): boolean {
  return aiStatus !== '' && manualStatus !== '' && aiStatus !== manualStatus;
}

const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onToggle,
  showFilters,
  onToggleFilters,
}) => {
  const { t } = useTranslation();
  // URL search params for filter state
  const [searchParams, setSearchParams] = useSearchParams();

  // UI filter values (for display purposes, mapped from store filters)
  const [filterValues, setFilterValues] = useState<Record<string, unknown>>(
    getDefaultFilterValues
  );

  // Track if we should skip the next filter sync (to avoid loops)
  const skipSyncRef = useRef(false);
  const isInitialMount = useRef(true);
  // Keep a ref to current filterValues so the storeFilters sync effect can
  // read them without being added to its dependency array (avoids loops)
  const filterValuesRef = useRef(filterValues);
  filterValuesRef.current = filterValues;

  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const toggleRowExpand = useCallback(
    (e: React.MouseEvent, componentId: string) => {
      e.stopPropagation();
      setExpandedRows(prev => {
        const next = new Set(prev);
        if (next.has(componentId)) {
          next.delete(componentId);
        } else {
          next.add(componentId);
        }
        return next;
      });
    },
    []
  );

  // Tooltip state for ticker tiles
  const [tooltip, setTooltip] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);

  const handleTileMouseEnter = useCallback(
    (e: React.MouseEvent<HTMLDivElement>, componentId: string) => {
      const rect = e.currentTarget.getBoundingClientRect();
      setTooltip({
        text: componentId,
        x: rect.left + rect.width / 2,
        y: rect.top - 8,
      });
    },
    []
  );

  const handleTileMouseLeave = useCallback(() => {
    setTooltip(null);
  }, []);

  const {
    componentResults,
    currentComponentResult,
    selectComponentAndFetchDetails,
    statusByComponentId,
    isLoading,
    isLoadingMore,
    hasMore,
    fetchMoreComponents,
    setFilters,
    filters: storeFilters,
  } = useComponentResultsStore();

  // Sort state — null means default (no user-selected sort, backend defaults to updatedAt desc)
  const [sortCol, setSortCol] = useState<SortColumn | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const handleSortClick = (col: SortColumn) => {
    if (col === 'status') {
      // Status column cycles through 5 modes: NOK → FN → FP → OK → unset
      const currentIndex = STATUS_SORT_MODES.indexOf(sortCol as SortColumn);
      if (currentIndex === STATUS_SORT_MODES.length - 1) {
        // Last mode → reset
        setSortCol(null);
        setSortOrder('asc');
        setFilters({ sort: 'updatedAt', order: 'desc' });
      } else {
        const next = STATUS_SORT_MODES[currentIndex + 1];
        setSortCol(next);
        setSortOrder('asc');
        setFilters({ sort: next, order: 'asc' });
      }
      return;
    }
    if (sortCol === col) {
      if (sortOrder === 'asc') {
        // asc → desc
        setSortOrder('desc');
        setFilters({ sort: col, order: 'desc' });
      } else {
        // desc → reset to default
        setSortCol(null);
        setSortOrder('asc');
        setFilters({ sort: 'updatedAt', order: 'desc' });
      }
    } else {
      // new column — start with asc
      setSortCol(col);
      setSortOrder('asc');
      setFilters({ sort: col, order: 'asc' });
    }
  };

  const getSortIndicator = (col: SortColumn): string => {
    if (sortCol !== col) {
      return '';
    }
    return sortOrder === 'asc' ? ' ↑' : ' ↓';
  };

  // Use backend-filtered results directly (no client-side filtering needed)
  const filteredResults = componentResults;

  const activeFilterCount = useMemo(
    () => countActiveFilters(filterValues),
    [filterValues]
  );

  // Initialize filters from URL on mount
  useEffect(() => {
    if (!isInitialMount.current) {
      return;
    }
    isInitialMount.current = false;

    const filtersFromUrl = deserializeFiltersFromUrl(searchParams);
    if (Object.keys(filtersFromUrl).length === 0) {
      return;
    }

    // Merge URL filters with defaults
    const mergedFilters = { ...getDefaultFilterValues(), ...filtersFromUrl };
    setFilterValues(mergedFilters);

    // Apply to backend store
    skipSyncRef.current = true;
    const backendFilters: Record<string, unknown> = {};

    if (filtersFromUrl.dateRange) {
      const dateRange = filtersFromUrl.dateRange as DateRangeValue;
      if (dateRange.from) {
        backendFilters.startDate = dateRange.from;
      }
      if (dateRange.to) {
        backendFilters.endDate = dateRange.to;
      }
    }

    if (filtersFromUrl.defectType) {
      backendFilters.defectTypes = filtersFromUrl.defectType as string[];
    }

    if (filtersFromUrl.componentId) {
      const componentId = filtersFromUrl.componentId as string;
      if (componentId.trim()) {
        backendFilters.componentIds = [componentId.trim()];
      }
    }

    if (filtersFromUrl.aiDefect) {
      backendFilters.aiDefect = filtersFromUrl.aiDefect as string;
    }
    if (filtersFromUrl.annotation) {
      backendFilters.annotation = filtersFromUrl.annotation as string;
    }
    if (filtersFromUrl.aiVsHuman) {
      backendFilters.aiVsHuman = filtersFromUrl.aiVsHuman as string;
    }

    if (Object.keys(backendFilters).length > 0) {
      setFilters(backendFilters);
    }
  }, [searchParams, setFilters]);

  // Sync UI filter values from store filters on mount and when store filters change
  useEffect(() => {
    if (skipSyncRef.current) {
      skipSyncRef.current = false;
      return;
    }

    // Guard against undefined storeFilters during store hydration
    if (!storeFilters) {
      return;
    }

    // Map store filters back to UI filter values.
    // Start from current values to preserve frontend-only filters
    // (aiDefect, annotation, aiVsHuman) which are not in storeFilters.
    const newFilterValues: Record<string, unknown> = {
      ...filterValuesRef.current,
    };

    // Map date range
    newFilterValues.dateRange = {
      from: storeFilters.startDate || null,
      to: storeFilters.endDate || null,
    };

    // Map defect types
    newFilterValues.defectType = storeFilters.defectTypes || [];

    // Map component ID
    newFilterValues.componentId =
      storeFilters.componentIds && storeFilters.componentIds.length > 0
        ? storeFilters.componentIds[0]
        : '';

    // Map backend-side filters
    newFilterValues.aiDefect = storeFilters.aiDefect || 'all';
    newFilterValues.annotation = storeFilters.annotation || 'all';
    newFilterValues.aiVsHuman = storeFilters.aiVsHuman || 'all';

    setFilterValues(newFilterValues);
  }, [storeFilters]);

  // Handle filter changes from UI - send to backend
  const handleFilterChange = useCallback(
    (filterId: string, value: unknown) => {
      // Update local UI state immediately for responsiveness
      const updatedFilterValues = { ...filterValues, [filterId]: value };
      setFilterValues(updatedFilterValues);

      // Update URL params
      const params = serializeFiltersToUrl(updatedFilterValues);
      setSearchParams(params, { replace: true });

      // Mark that we're about to update the store (skip next sync)
      skipSyncRef.current = true;

      // Map ALL UI filter values to backend filter params (not just the one that changed)
      // IMPORTANT: Always set all fields (use undefined to clear) to avoid stale values
      const backendFilters: Record<string, unknown> = {};

      // Map date range - always set both fields
      const dateRange = updatedFilterValues.dateRange as DateRangeValue;
      backendFilters.startDate = dateRange?.from || undefined;
      backendFilters.endDate = dateRange?.to || undefined;

      // Map defect types - always set (empty array to clear)
      const defectTypes = updatedFilterValues.defectType as string[];
      backendFilters.defectTypes =
        defectTypes && defectTypes.length > 0 ? defectTypes : [];

      // Map component ID - always set (empty array to clear)
      const componentId = updatedFilterValues.componentId as string;
      backendFilters.componentIds =
        componentId && componentId.trim() ? [componentId.trim()] : [];

      // Map AI/annotation/status filters
      backendFilters.aiDefect = updatedFilterValues.aiDefect as string;
      backendFilters.annotation = updatedFilterValues.annotation as string;
      backendFilters.aiVsHuman = updatedFilterValues.aiVsHuman as string;

      // Send ALL filters to backend via store
      setFilters(backendFilters);
    },
    [setFilters, setSearchParams, filterValues]
  );

  // Keyboard navigation for table rows
  const selectedRowRef = useRef<HTMLTableRowElement>(null);
  const drawerContentRef = useRef<HTMLDivElement>(null);

  // Column resize
  const { colWidths, thRefs, tableRef, handleColResizeMouseDown } =
    useColumnResize({
      isOpen,
      drawerContentRef,
    });

  // Draggable overlay state
  const DEFAULT_EXPANDED_HEIGHT = 340;
  const MAX_HEIGHT_RATIO = 0.92;
  const SNAP_THRESHOLD = 116; // 76 + 40
  const [drawerHeight, setDrawerHeight] = useState(DEFAULT_EXPANDED_HEIGHT);
  const overlayRef = useRef<HTMLDivElement>(null);
  const currentHeightRef = useRef(DEFAULT_EXPANDED_HEIGHT);

  // Drag handler — uses direct DOM manipulation for smooth 60fps, syncs to React on end
  const handleDragMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const startY = e.clientY;
      const startHeight = currentHeightRef.current;

      if (overlayRef.current) {
        overlayRef.current.style.transition = 'none';
      }
      document.body.style.cursor = 'ns-resize';
      document.body.style.userSelect = 'none';

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const maxHeight = window.innerHeight * MAX_HEIGHT_RATIO;
        const deltaY = startY - moveEvent.clientY;
        const newHeight = Math.max(
          76,
          Math.min(maxHeight, startHeight + deltaY)
        );
        currentHeightRef.current = newHeight;
        if (overlayRef.current) {
          overlayRef.current.style.height = `${newHeight}px`;
        }
      };

      const handleMouseUp = () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';

        if (overlayRef.current) {
          overlayRef.current.style.transition = '';
        }

        if (currentHeightRef.current < SNAP_THRESHOLD) {
          // Snap to collapsed — reset height for next expand
          currentHeightRef.current = DEFAULT_EXPANDED_HEIGHT;
          setDrawerHeight(DEFAULT_EXPANDED_HEIGHT);
          onToggle();
        } else {
          setDrawerHeight(currentHeightRef.current);
        }
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      e.preventDefault();
    },
    [onToggle]
  );

  // Touch drag handler
  const handleDragTouchStart = useCallback(
    (e: React.TouchEvent) => {
      const startY = e.touches[0].clientY;
      const startHeight = currentHeightRef.current;

      if (overlayRef.current) {
        overlayRef.current.style.transition = 'none';
      }

      const handleTouchMove = (moveEvent: TouchEvent) => {
        const maxHeight = window.innerHeight * MAX_HEIGHT_RATIO;
        const deltaY = startY - moveEvent.touches[0].clientY;
        const newHeight = Math.max(
          76,
          Math.min(maxHeight, startHeight + deltaY)
        );
        currentHeightRef.current = newHeight;
        if (overlayRef.current) {
          overlayRef.current.style.height = `${newHeight}px`;
        }
        moveEvent.preventDefault();
      };

      const handleTouchEnd = () => {
        document.removeEventListener('touchmove', handleTouchMove);
        document.removeEventListener('touchend', handleTouchEnd);

        if (overlayRef.current) {
          overlayRef.current.style.transition = '';
        }

        if (currentHeightRef.current < SNAP_THRESHOLD) {
          currentHeightRef.current = DEFAULT_EXPANDED_HEIGHT;
          setDrawerHeight(DEFAULT_EXPANDED_HEIGHT);
          onToggle();
        } else {
          setDrawerHeight(currentHeightRef.current);
        }
      };

      document.addEventListener('touchmove', handleTouchMove, {
        passive: false,
      });
      document.addEventListener('touchend', handleTouchEnd);
      e.preventDefault();
    },
    [onToggle]
  );

  // Scroll selected row into view when drawer opens
  useEffect(() => {
    if (isOpen && selectedRowRef.current && drawerContentRef.current) {
      // Wait for drawer expand animation to settle
      const timer = setTimeout(() => {
        const container = drawerContentRef.current;
        const row = selectedRowRef.current;
        if (!container || !row) {
          return;
        }

        // Account for sticky thead height
        const thead = container.querySelector('thead');
        const headerHeight = thead ? thead.offsetHeight : 0;

        const rowTop = row.offsetTop - headerHeight;
        const rowBottom = row.offsetTop + row.offsetHeight;
        const scrollTop = container.scrollTop;
        const visibleTop = scrollTop + headerHeight;
        const visibleBottom = scrollTop + container.clientHeight;

        // Only scroll if the row is not fully visible
        if (rowTop < visibleTop || rowBottom > visibleBottom) {
          container.scrollTo({
            top: rowTop - headerHeight,
            behavior: 'smooth',
          });
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle keyboard navigation when drawer is open and table is focused
      if (!isOpen || filteredResults.length === 0) {
        return;
      }

      // Check if focus is within the table
      const activeElement = document.activeElement;
      const isTableFocused =
        activeElement?.tagName === 'TR' ||
        activeElement?.closest('.history-table');

      if (!isTableFocused) {
        return;
      }

      const currentIndex = filteredResults.findIndex(
        c => c.componentId === currentComponentResult?.componentId
      );

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          if (currentIndex < filteredResults.length - 1) {
            selectComponentAndFetchDetails(
              filteredResults[currentIndex + 1].componentId
            );
          }
          break;

        case 'ArrowUp':
          event.preventDefault();
          if (currentIndex > 0) {
            selectComponentAndFetchDetails(
              filteredResults[currentIndex - 1].componentId
            );
          }
          break;

        case 'Enter':
        case ' ':
          event.preventDefault();
          if (currentIndex >= 0) {
            selectComponentAndFetchDetails(
              filteredResults[currentIndex].componentId
            );
          }
          break;

        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    isOpen,
    filteredResults,
    currentComponentResult,
    selectComponentAndFetchDetails,
  ]);

  const isComponentSelected = (component: ComponentResultData) =>
    currentComponentResult?.componentId === component.componentId;

  const getComponentStatusClass = (component: ComponentResultData) => {
    const status = statusByComponentId[component.componentId]?.status;
    if (status === 'in_progress') {
      return 'in-progress';
    }
    return '';
  };

  const handleRowClick = (component: ComponentResultData) => {
    selectComponentAndFetchDetails(component.componentId);
  };

  // Handle scroll to load more components
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const target = e.target as HTMLDivElement;
      const scrollBottom =
        target.scrollHeight - target.scrollTop - target.clientHeight;

      // Load more when within 100px of the bottom
      if (scrollBottom < 100 && hasMore && !isLoadingMore && !isLoading) {
        fetchMoreComponents();
      }
    },
    [hasMore, isLoadingMore, isLoading, fetchMoreComponents]
  );

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
  };

  // Render the ticker tiles (shared between collapsed and expanded views)
  const renderTicker = () => (
    <div className="history-ticker-bar">
      <div className="ticker-label">
        <button
          className={`ticker-expand-btn ${isOpen ? 'expanded' : ''}`}
          onClick={onToggle}
          title={
            isOpen
              ? t('history.collapseHistoryHotkey')
              : t('history.expandFullHistory')
          }
          aria-label={
            isOpen ? t('history.collapseHistory') : t('history.expandHistory')
          }
        >
          <ExpandLessIcon style={{ fontSize: 16 }} />
        </button>
      </div>

      <div className="ticker-scroll">
        {filteredResults.length === 0 ? (
          <div className="ticker-empty">
            {(componentResults || []).length === 0
              ? t('history.noHistory')
              : t('history.noFilterResults')}
          </div>
        ) : (
          filteredResults.map((component, index) => {
            const aiStatus = classifyAiStatus(component);
            const manualStatus = classifyManualStatus(component);
            const isSelected = isComponentSelected(component);
            const isLatest = index === 0;
            const hasDiscrepancy = hasStatusDiscrepancy(aiStatus, manualStatus);
            const overallStatus = classifyOverallStatus(component);
            const tileLiveStatus =
              statusByComponentId[component.componentId]?.status;
            const tileIsInProgress =
              tileLiveStatus === 'started' || tileLiveStatus === 'in_progress';
            const statusText = tileIsInProgress
              ? 'In Progress'
              : overallStatus === 'nok'
                ? 'NOK'
                : overallStatus === 'ok'
                  ? 'OK'
                  : overallStatus === 'false-negative'
                    ? 'False Negative'
                    : overallStatus === 'false-positive'
                      ? 'False Positive'
                      : '-';
            const defects = getAIDefects(component);
            const defectLabel =
              (overallStatus === 'nok' || overallStatus === 'false-negative') &&
              defects.length > 0
                ? `NOK: ${defects[0]}`
                : statusText;

            return (
              <div
                key={component.componentId}
                className={`part-tile manual-status-${manualStatus} status-${aiStatus} overall-${overallStatus} ${hasDiscrepancy ? 'orange-border' : ''} ${isSelected ? 'is-selected' : ''} ${isLatest ? 'is-latest' : ''}`}
                onClick={() => handleRowClick(component)}
                onMouseEnter={e =>
                  handleTileMouseEnter(e, component.componentId)
                }
                onMouseLeave={handleTileMouseLeave}
                role="button"
                tabIndex={0}
                aria-label={`Component ${component.componentId} - ${statusText}`}
              >
                {isLatest && <span className="latest-star">&#9733;</span>}
                <span className="part-id">
                  {truncateMiddle(component.componentId)}
                </span>
                <span className="part-status-text">{defectLabel}</span>
                <span className="part-time">
                  {formatDateTime(component.createdAt)}
                </span>
              </div>
            );
          })
        )}
      </div>

      <span className="ticker-count">
        {t('history.parts', { count: filteredResults.length })}
      </span>
    </div>
  );

  return (
    <div className="history-drawer" data-component-name="HistoryDrawer">
      {/* Expanded: Overlay panel (fixed position, overlays content) */}
      {isOpen && (
        <div
          ref={overlayRef}
          className="history-drawer-overlay"
          style={{ height: drawerHeight }}
        >
          {/* Drag handle */}
          <div
            className="drawer-drag-handle"
            onMouseDown={handleDragMouseDown}
            onTouchStart={handleDragTouchStart}
          />

          {/* Expanded header */}
          <div className="drawer-header">
            <div className="drawer-header-left">
              <span className="drawer-title">{t('history.title')}</span>
              <button
                className={`drawer-filter-btn ${showFilters ? 'active' : ''}`}
                onClick={onToggleFilters}
                title={t('history.toggleFilters')}
              >
                <FilterAltIcon style={{ fontSize: 13 }} />
                {t('history.filter')}
                {activeFilterCount > 0 && (
                  <span className="filter-badge">{activeFilterCount}</span>
                )}
              </button>
            </div>

            <button
              className="drawer-expand-btn"
              onClick={onToggle}
              title={t('history.collapseHistory')}
            >
              {t('history.collapse')}
              <ExpandMoreIcon style={{ fontSize: 16 }} />
            </button>
          </div>

          {/* Filter panel */}
          {showFilters && (
            <FilterPanel
              filterValues={filterValues}
              onFilterChange={handleFilterChange}
              components={componentResults || []}
            />
          )}

          {/* Table content */}
          <div
            className="drawer-content"
            ref={drawerContentRef}
            onScroll={handleScroll}
          >
            {isLoading ? (
              <div className="drawer-loading">{t('history.loading')}</div>
            ) : filteredResults.length === 0 ? (
              <div className="drawer-empty">
                {(componentResults || []).length === 0
                  ? t('history.noHistory')
                  : t('history.noFilterResults')}
              </div>
            ) : (
              <table
                className="history-table"
                ref={tableRef}
                style={{
                  minWidth: Object.values(colWidths).reduce((a, b) => a + b, 0),
                }}
              >
                <thead>
                  <tr>
                    <th
                      ref={el => {
                        thRefs.current['time'] = el;
                      }}
                      className={`col-time sortable-col${sortCol === 'updatedAt' ? ' sorted' : ''}`}
                      style={{ width: colWidths.time }}
                      onClick={() => handleSortClick('updatedAt')}
                      title={t('history.sortDateTime')}
                    >
                      {t('history.dateTime')}
                      {getSortIndicator('updatedAt')}
                      <div
                        className="col-resize-handle"
                        onMouseDown={e => handleColResizeMouseDown(e, 'time')}
                      />
                    </th>
                    <th
                      ref={el => {
                        thRefs.current['id'] = el;
                      }}
                      className={`col-id sortable-col${sortCol === 'componentId' ? ' sorted' : ''}`}
                      style={{ width: colWidths.id }}
                      onClick={() => handleSortClick('componentId')}
                      title={t('history.sortComponentId')}
                    >
                      {t('history.componentId')}
                      {getSortIndicator('componentId')}
                      <div
                        className="col-resize-handle"
                        onMouseDown={e => handleColResizeMouseDown(e, 'id')}
                      />
                    </th>

                    <th
                      ref={el => {
                        thRefs.current['sequence'] = el;
                      }}
                      className="col-sequence"
                      style={{ width: colWidths.sequence }}
                    >
                      {t('history.sequence')}
                      <div
                        className="col-resize-handle"
                        onMouseDown={e =>
                          handleColResizeMouseDown(e, 'sequence')
                        }
                      />
                    </th>
                    <th
                      ref={el => {
                        thRefs.current['status'] = el;
                      }}
                      className={`col-status sortable-col${STATUS_SORT_MODES.includes(sortCol as SortColumn) ? ' sorted' : ''}`}
                      style={{ width: colWidths.status }}
                      onClick={() => handleSortClick('status')}
                      title={t('history.sortStatus')}
                    >
                      {t('history.status')}
                      {STATUS_SORT_LABELS[sortCol || ''] || ''}
                      <div
                        className="col-resize-handle"
                        onMouseDown={e => handleColResizeMouseDown(e, 'status')}
                      />
                    </th>
                    <th
                      ref={el => {
                        thRefs.current['aiDefects'] = el;
                      }}
                      className={`col-ai-defects sortable-col${sortCol === 'aiDefectCount' ? ' sorted' : ''}`}
                      style={{ width: colWidths.aiDefects }}
                      onClick={() => handleSortClick('aiDefectCount')}
                      title={t('history.sortAiDefects')}
                    >
                      {t('history.aiDefects')}
                      {getSortIndicator('aiDefectCount')}
                      <div
                        className="col-resize-handle"
                        onMouseDown={e =>
                          handleColResizeMouseDown(e, 'aiDefects')
                        }
                      />
                    </th>
                    <th
                      ref={el => {
                        thRefs.current['manualDefects'] = el;
                      }}
                      className={`col-manual-defects sortable-col${sortCol === 'manualDefectCount' ? ' sorted' : ''}`}
                      style={{ width: colWidths.manualDefects }}
                      onClick={() => handleSortClick('manualDefectCount')}
                      title={t('history.sortManualDefects')}
                    >
                      {t('history.manual')}
                      {getSortIndicator('manualDefectCount')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResults.map(component => {
                    const status = classifyOverallStatus(component);
                    const aiDefects = getAIDefects(component);
                    const manualDefects = getManualDefects(component);
                    const hasManual = hasManualAnnotation(component);
                    const isSelected = isComponentSelected(component);
                    const statusClass = getComponentStatusClass(component);
                    const liveStatus =
                      statusByComponentId[component.componentId]?.status;
                    const isInProgress =
                      liveStatus === 'started' || liveStatus === 'in_progress';
                    const statusText = isInProgress
                      ? t('history.inProgress')
                      : status === 'nok'
                        ? 'NOK'
                        : status === 'ok'
                          ? 'OK'
                          : status === 'false-positive'
                            ? t('history.falsePositive')
                            : status === 'false-negative'
                              ? t('history.falseNegative')
                              : '-';

                    return (
                      <tr
                        key={component.componentId}
                        ref={isSelected ? selectedRowRef : undefined}
                        className={`history-row ${isSelected ? 'selected' : ''} ${statusClass} status-${status}`}
                        onClick={() => handleRowClick(component)}
                        tabIndex={0}
                        role="button"
                        aria-label={t('history.inspectionAria', {
                          componentId: component.componentId,
                          status: statusText,
                        })}
                      >
                        <td className="col-time">
                          {formatDateTime(component.createdAt)}
                        </td>
                        <td className="col-id" title={component.componentId}>
                          {truncateStart(component.componentId)}
                        </td>

                        <td className="col-sequence">
                          <span className="sequence-cell">
                            {component.sequenceName || '-'}
                          </span>
                        </td>
                        <td className="col-status">
                          {isInProgress ? (
                            <span className="status-badge status-in-progress">
                              <span className="spinner" />
                              {statusText}
                            </span>
                          ) : (
                            <span className={`status-badge status-${status}`}>
                              {statusText}
                            </span>
                          )}
                        </td>
                        {/* AI Defects */}
                        <td className="col-ai-defects">
                          {aiDefects.length > 0 ? (
                            <div className="defect-chips-wrapper">
                              <div
                                className={`defect-chips ${
                                  expandedRows.has(component.componentId)
                                    ? 'expanded'
                                    : ''
                                }`}
                              >
                                {aiDefects.map((defect, idx) => (
                                  <span
                                    key={idx}
                                    className="defect-chip"
                                    style={{
                                      backgroundColor:
                                        getDefectBackgroundColor(defect),
                                      color: getDefectTextColor(defect),
                                    }}
                                    title={defect}
                                  >
                                    {defect}
                                  </span>
                                ))}
                              </div>
                              {aiDefects.length > 2 && (
                                <button
                                  className="defect-expand-btn"
                                  onClick={e =>
                                    toggleRowExpand(e, component.componentId)
                                  }
                                  title={
                                    expandedRows.has(component.componentId)
                                      ? t('history.collapse')
                                      : t('history.showAll')
                                  }
                                >
                                  {expandedRows.has(component.componentId) ? (
                                    <ExpandLessIcon fontSize="inherit" />
                                  ) : (
                                    <ExpandMoreIcon fontSize="inherit" />
                                  )}
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="no-defects">
                              {t('history.none')}
                            </span>
                          )}
                        </td>

                        {/* Manual Defects */}
                        <td className="col-manual-defects">
                          {!hasManual ? (
                            <span className="no-annotation">—</span>
                          ) : manualDefects.length === 0 ? (
                            <span className="manual-ok-badge">OK</span>
                          ) : (
                            <div className="defect-chips">
                              {manualDefects.map((defect, idx) => (
                                <span
                                  key={idx}
                                  className="defect-chip manual-chip"
                                  style={{
                                    backgroundColor:
                                      getDefectBackgroundColor(defect),
                                    color: getDefectTextColor(defect),
                                  }}
                                  title={defect}
                                >
                                  {defect}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {/* Loading more indicator */}
            {isLoadingMore && (
              <div className="drawer-loading-more">
                {t('history.loadingMore')}
              </div>
            )}
            {/* End of list indicator */}
            {!hasMore && filteredResults.length > 0 && (
              <div className="drawer-end-of-list">
                {t('history.showingAllComponents', {
                  count: filteredResults.length,
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ticker — only visible in collapsed state */}
      {!isOpen && renderTicker()}

      {/* Fixed-position tooltip for ticker tiles */}
      {tooltip && (
        <div
          className="tile-tooltip"
          style={{
            left: tooltip.x,
            top: tooltip.y,
          }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
};

export default HistoryDrawer;
