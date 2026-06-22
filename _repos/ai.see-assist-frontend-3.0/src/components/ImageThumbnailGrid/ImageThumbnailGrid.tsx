import {
  useComponentResultsStore,
  imageReadySubject,
} from '../../store/componentResultsStore';
import { ComponentResultData } from '../../types/componentResult.interface';
import { getAIDefects } from '../../utils/getAIDefects';
import {
  getDefectBackgroundColor,
  getDefectTextColor,
} from '../../utils/defectColors';
import { getClassification } from '../../utils/defineInspectionResult';
import { inspectionCompleteSubject } from '../../store/componentResultsStore';

import {
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Chip,
  OutlinedInput,
  Box,
  SelectChangeEvent,
  Pagination,
  Stack,
  Typography,
  Tooltip,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import './ImageThumbnailGrid.css';
import { useAvailableFilters } from '../../queries/components.query';
import { useState, useRef, useEffect } from 'react';
import FilterListIcon from '@mui/icons-material/FilterList';
import { useTranslation } from 'react-i18next';
import { useConfigStore } from '../../store/configStore';
import { useConfig } from '../../hooks/useConfig';

export const ImageThumbnailGrid = () => {
  const { getHumanDefectTypes } = useConfig();
  const availableDefectTypes = getHumanDefectTypes();

  // Track which components have images currently uploading to Azure
  const [uploadingIds, setUploadingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const completeSub = inspectionCompleteSubject.subscribe(event => {
      const { componentId } = event.component;
      setUploadingIds(prev => new Set(prev).add(componentId));
      // Auto-clear after 30s to handle local storage (no image:ready event)
      setTimeout(() => {
        setUploadingIds(prev => {
          const next = new Set(prev);
          next.delete(componentId);
          return next;
        });
      }, 30_000);
    });

    const readySub = imageReadySubject.subscribe(event => {
      setUploadingIds(prev => {
        const next = new Set(prev);
        next.delete(event.componentId);
        return next;
      });
    });

    return () => {
      completeSub.unsubscribe();
      readySub.unsubscribe();
    };
  }, []);

  // State for filter expansion
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);

  // Get page size from config store
  const { getConfigValue } = useConfigStore();
  const PAGE_SIZE = Number(getConfigValue('VITE_PAGE_SIZE')) || 25; // Default to 25 if not configured

  // Toggle filter visibility
  const toggleFilter = () => {
    setIsFilterExpanded(!isFilterExpanded);
  };

  // Initialize pagination parameters on component mount
  useEffect(() => {
    setFilters({
      ...filters,
      offset: 0,
      limit: PAGE_SIZE,
    });
  }, []); // Empty dependency array ensures this runs only once on mount

  // Connect to the store
  const {
    componentResults,
    currentComponentResult,
    setCurrentComponentResult,
    selectComponentAndFetchDetails,
    statusByComponentId,
    filters,
    setFilters,
    isLoading,
    totalCount,
  } = useComponentResultsStore();

  // Fetch available filters from backend
  const { data: availableFilters, isLoading: isLoadingFilters } =
    useAvailableFilters();

  // Handle capture ID filter changes
  const handleCaptureIdChange = (event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    const captureIds = typeof value === 'string' ? value.split(',') : value;

    // Update filters in the store
    setFilters({
      ...filters,
      captureIds,
    });
    // Reset to first page when filters change
    setPage(1);
  };

  const handlePageChange = (
    _event: React.ChangeEvent<unknown>,
    newPage: number
  ) => {
    setPage(newPage);
    // Update filters to fetch the correct page
    setFilters({
      ...filters,
      offset: (newPage - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    });
  };

  // Calculate total pages
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  // Determine if a component is selected
  const isComponentSelected = (component: ComponentResultData) => {
    if (currentComponentResult) {
      // Check both id and componentId to handle different component structures
      return (
        component.componentId &&
        currentComponentResult.componentId === component.componentId
      );
    }
    return false;
  };

  // Determine the CSS class for a component based on its status
  const getComponentStatusClass = (component: ComponentResultData) => {
    const status = statusByComponentId[component.componentId]?.status;
    if (status === 'in_progress') {
      return 'component-in-progress';
    }
    if (status === 'completed') {
      return '';
    } // custom styles for completed components can be added
    return '';
  };

  const { t } = useTranslation();

  // Handle defect type filter changes
  const handleDefectTypeChange = (event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    const defectTypes = typeof value === 'string' ? value.split(',') : value;
    setFilters({
      ...filters,
      defectTypes,
    });
    setPage(1);
  };

  // Render thumbnails
  return (
    <div className="components-table-container" ref={tableContainerRef}>
      {/* Filter toggle line */}
      <div className="filter-toggle-line" onClick={toggleFilter}>
        <div className="filter-toggle-icon">
          <FilterListIcon fontSize="small" />
          {filters.captureIds && filters.captureIds.length > 0 && (
            <span className="filter-badge">{filters.captureIds.length}</span>
          )}
        </div>
      </div>

      {/* Capture ID Filter - conditionally rendered */}
      {isFilterExpanded && (
        <div className="filter-container">
          <FormControl sx={{ m: 0.5, width: 250, borderRadius: '8px' }}>
            <InputLabel id="capture-id-filter-label" size="small">
              {t('history.filterByCaptureId', 'Filter by Capture ID')}
            </InputLabel>
            <Select
              labelId="capture-id-filter-label"
              id="capture-id-filter"
              multiple
              value={filters.captureIds || []}
              onChange={handleCaptureIdChange}
              input={
                <OutlinedInput
                  id="select-multiple-chip"
                  label={t('history.filterByCaptureId', 'Filter by Capture ID')}
                  size="small"
                />
              }
              renderValue={selected => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {selected.map(value => (
                    <Chip key={value} label={value} size="small" />
                  ))}
                </Box>
              )}
              disabled={isLoadingFilters}
              size="small"
              sx={{ borderRadius: '8px' }}
            >
              {availableFilters?.captureIds?.map((captureId: string) => (
                <MenuItem key={captureId} value={captureId}>
                  {captureId}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl sx={{ m: 0.5, width: 250, borderRadius: '8px' }}>
            <InputLabel id="defect-type-filter-label" size="small">
              {t('history.filterByDefects', 'Filter by Defects')}
            </InputLabel>
            <Select
              labelId="defect-type-filter-label"
              id="defect-type-filter"
              multiple
              value={filters.defectTypes || []}
              onChange={handleDefectTypeChange}
              input={
                <OutlinedInput
                  id="select-multiple-chip"
                  label={t('history.filterByDefects', 'Filter by Defects')}
                  size="small"
                />
              }
              renderValue={selected => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {selected.map(value => (
                    <Chip key={value} label={value} size="small" />
                  ))}
                </Box>
              )}
              disabled={isLoadingFilters}
              size="small"
              sx={{ borderRadius: '8px' }}
            >
              {availableDefectTypes.map(defectType => (
                <MenuItem key={defectType} value={defectType}>
                  {defectType}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </div>
      )}

      <table className="components-table">
        <thead>
          <tr>
            <th>{t('imageGrid.table.componentId')}</th>
            <th>{t('imageGrid.table.classification')}</th>
            <th>{t('imageGrid.table.aiDefects')}</th>
            <th>{t('imageGrid.table.manualDefects')}</th>
            <th data-component-name="ImageThumbnailGrid">
              {t('imageGrid.table.date')}
            </th>
          </tr>
        </thead>
        <tbody>
          {componentResults.map(component => (
            <tr
              key={`${component.componentId}-${component.createdAt}`}
              onClick={() => {
                selectComponentAndFetchDetails(component.componentId).catch(
                  error => {
                    console.error('Failed to select component:', error);
                    // Fallback to direct selection if the advanced fetching fails
                    setCurrentComponentResult(component);
                  }
                );
              }}
              className={`${isComponentSelected(component) ? 'selected' : ''} ${getComponentStatusClass(component)}`}
            >
              <td>{component.componentId}</td>
              <td>
                {component.inspectionCompleted ? (
                  <span
                    className={`classification-tag ${getClassification(
                      component
                    )
                      .toLowerCase()
                      .replace(' ', '-')}`}
                  >
                    {getClassification(component)}
                  </span>
                ) : (
                  <div className="spinner-container">
                    <CircularProgress size={20} />
                  </div>
                )}
              </td>
              <td>
                {component.inspectionCompleted ? (
                  <div className="defect-labels">
                    {getAIDefects(component).map((label, index) => (
                      <span
                        key={index}
                        className="defect-tag"
                        style={{
                          backgroundColor: getDefectBackgroundColor(label),
                          color: getDefectTextColor(label),
                        }}
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="spinner-container">
                    <CircularProgress size={20} />
                  </div>
                )}
              </td>
              <td>
                {component.manualImageResults ? (
                  <div className="defect-labels">
                    {Array.from(
                      new Set(
                        component.manualImageResults
                          .map(result =>
                            result.imageResultLabels
                              ?.map(label => label.label)
                              .filter(label => label && label !== 'Ok')
                          )
                          .flat()
                      )
                    ).map((label, index) => (
                      <span
                        key={index}
                        className="defect-tag"
                        style={{
                          backgroundColor: getDefectBackgroundColor(label),
                          color: getDefectTextColor(label),
                        }}
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                ) : (
                  '--'
                )}
              </td>
              <td>
                {new Date(component.createdAt).toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: '2-digit',
                  year: '2-digit',
                })}{' '}
                <span className="time-display">
                  {new Date(component.createdAt).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
                {uploadingIds.has(component.componentId) && (
                  <Tooltip title={t('imageGrid.uploadingCloud')}>
                    <CloudUploadIcon
                      fontSize="small"
                      sx={{
                        ml: 0.5,
                        verticalAlign: 'middle',
                        color: 'text.secondary',
                      }}
                    />
                  </Tooltip>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Pagination Controls */}
      <div className="pagination-container">
        {isLoading ? (
          <CircularProgress size={24} />
        ) : (
          <Stack spacing={2} sx={{ mt: 2, mb: 2 }}>
            <Box
              display="flex"
              justifyContent="space-between"
              alignItems="center"
            >
              <Typography variant="body2">
                {t('history.showingRange', {
                  from:
                    componentResults.length > 0
                      ? (page - 1) * PAGE_SIZE + 1
                      : 0,
                  to: Math.min(page * PAGE_SIZE, totalCount),
                  total: totalCount,
                  defaultValue:
                    'Showing {{from}}-{{to}} of {{total}} components',
                })}
              </Typography>
              <Pagination
                count={totalPages}
                page={page}
                onChange={handlePageChange}
                color="primary"
                size="small"
                siblingCount={1}
                boundaryCount={1}
              />
            </Box>
          </Stack>
        )}
      </div>
    </div>
  );
};
