import React from 'react';
import './InspectionResultView.css';
import { formatTime } from '../../../utils/formatTime.function';
import { formatDateFromTimestamp } from '../../../utils/formatDate.function';
import { ComponentResultData } from '../../../types/componentResult.interface';
import { getAIDefects } from '../../../utils/getAIDefects';
import {
  getDefectBackgroundColor,
  getDefectTextColor,
} from '../../../utils/defectColors';
import {
  Paper,
  Typography,
  Chip,
  Grid,
  Box,
  IconButton,
  Tooltip,
} from '@mui/material';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useComponentResultsStore } from '../../../store/componentResultsStore';
import { useTranslation } from 'react-i18next';

interface InspectionResultViewProps {
  showHumanOverlay: boolean;
  setShowHumanOverlay: React.Dispatch<React.SetStateAction<boolean>>;
  showAISegmentation: boolean;
  setShowAISegmentation: React.Dispatch<React.SetStateAction<boolean>>;
}

const InspectionResultView: React.FC<InspectionResultViewProps> = ({
  showHumanOverlay,
  setShowHumanOverlay,
  showAISegmentation,
  setShowAISegmentation,
}) => {
  const { currentComponentResult: current } = useComponentResultsStore();
  const { t } = useTranslation();

  const renderDefectChips = (labels: string[], _type: 'ai' | 'human') => {
    if (labels.length === 0) {
      return null;
    }

    return (
      <Box className="classification-wrapper">
        {labels.map((label, index) => (
          <Chip
            key={index}
            label={label}
            className="defect-chip"
            style={{
              backgroundColor: getDefectBackgroundColor(label),
              color: getDefectTextColor(label),
            }}
          />
        ))}
      </Box>
    );
  };

  const renderAIDefects = (component: ComponentResultData) => {
    const defects = getAIDefects(component);
    return renderDefectChips(defects, 'ai');
  };

  const renderHumanDefects = (component: ComponentResultData) => {
    const uniqueLabels = new Set<string>();
    component.manualImageResults?.forEach(result => {
      if (result.imageResultLabels && result.imageResultLabels.length > 0) {
        result.imageResultLabels.forEach(label => {
          if (label.label) {
            uniqueLabels.add(label.label);
          }
        });
      }
    });
    return renderDefectChips(Array.from(uniqueLabels), 'human');
  };

  const getImageCountClass = (processed: number, total: number) => {
    if (processed > total) {
      return 'detail-value-error';
    }
    if (processed < total) {
      return 'detail-value-warning';
    }
    return 'detail-value-success';
  };

  return (
    <Paper elevation={0} className="result-wrapper">
      <Box className="result-section">
        <Box className="section-header">
          <Tooltip
            title={
              showAISegmentation
                ? 'Hide AI segmentation'
                : 'Show AI segmentation'
            }
          >
            <IconButton
              onClick={() => setShowAISegmentation(!showAISegmentation)}
              size="small"
              sx={{ marginRight: '8px' }}
            >
              {showAISegmentation ? (
                <VisibilityIcon fontSize="small" />
              ) : (
                <VisibilityOffIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>
          <Typography variant="subtitle2" className="section-title">
            {t('imageDetailModal.aiClassification')}
          </Typography>
          {current ? renderAIDefects(current) : null}
        </Box>
      </Box>

      <Box className="result-section">
        <Box className="section-header">
          <Tooltip
            title={
              showHumanOverlay
                ? 'Hide human annotation points'
                : 'Show human annotation points'
            }
          >
            <IconButton
              onClick={() => setShowHumanOverlay(!showHumanOverlay)}
              size="small"
              sx={{ marginRight: '8px' }}
            >
              {showHumanOverlay ? (
                <VisibilityIcon fontSize="small" />
              ) : (
                <VisibilityOffIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>
          <Typography variant="subtitle2" className="section-title">
            {t('imageDetailModal.humanClassification')}
          </Typography>
          {current ? renderHumanDefects(current) : null}
        </Box>
      </Box>

      <Box className="divider" />

      <Grid container spacing={2} className="details-grid">
        <Grid item xs={12} sm={6} className="details-column">
          <Box className="detail-row">
            <Box className="detail-header">
              <CalendarTodayIcon className="detail-icon" />
              <Typography className="detail-label">
                {t('imageDetailModal.date')}
              </Typography>
            </Box>
            {current && (
              <Typography className="detail-value">
                {formatDateFromTimestamp(new Date(current.createdAt).getTime())}
              </Typography>
            )}
          </Box>

          <Box className="detail-row">
            <Box className="detail-header">
              <AccessTimeIcon className="detail-icon" />
              <Typography className="detail-label">
                {t('imageDetailModal.time')}
              </Typography>
            </Box>
            {current && (
              <Typography className="detail-value">
                {formatTime(new Date(current.createdAt).getTime())}
              </Typography>
            )}
          </Box>
        </Grid>

        <Grid item xs={12} sm={6} className="details-column">
          <Box className="detail-row">
            <Box className="detail-header">
              <FingerprintIcon className="detail-icon" />
              <Typography className="detail-label">
                {t('imageDetailModal.componentId')}
              </Typography>
            </Box>
            {current && (
              <Typography className="detail-value">
                {current.componentId}
              </Typography>
            )}
          </Box>

          <Box className="detail-row">
            <Box className="detail-header">
              <PhotoLibraryIcon className="detail-icon" />
              <Typography className="detail-label">
                {t('imageDetailModal.images')}
              </Typography>
            </Box>
            {current && (
              <Typography
                className={`detail-value ${getImageCountClass(
                  current.processedImages,
                  current.totalImages
                )}`}
              >
                {current.processedImages}/{current.totalImages}
              </Typography>
            )}
          </Box>
        </Grid>
      </Grid>
    </Paper>
  );
};

export default InspectionResultView;
