import React from 'react';
import { Box, Grid, Paper, Typography } from '@mui/material';
import GridViewIcon from '@mui/icons-material/GridView';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import AspectRatioIcon from '@mui/icons-material/AspectRatio';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import { useTranslation } from 'react-i18next';

interface ImageMetadataGridProps {
  componentId?: string;
  captureDate?: string;
  imageSize: { width: number; height: number } | null;
  position: { row: number; col: number } | null;
}

/**
 * Displays image metadata in a grid layout.
 * Used by ImageDetailModal to show component ID, date, resolution, and grid position.
 */
export const ImageMetadataGrid: React.FC<ImageMetadataGridProps> = ({
  componentId,
  captureDate,
  imageSize,
  position,
}) => {
  const { t } = useTranslation();

  return (
    <Grid container spacing={2}>
      <Grid item xs={12} sm={6} md={3}>
        <Paper
          elevation={0}
          sx={{
            p: 2,
            height: '100%',
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: '12px',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              mb: 1,
            }}
          >
            <FingerprintIcon sx={{ mr: 1, color: 'text.secondary' }} />
            <Typography variant="subtitle2" color="text.secondary">
              {t('imageDetailModal.componentId')}
            </Typography>
          </Box>
          <Typography variant="body1" sx={{ fontWeight: 500 }}>
            {componentId || '-'}
          </Typography>
        </Paper>
      </Grid>

      <Grid item xs={12} sm={6} md={3}>
        <Paper
          elevation={0}
          sx={{
            p: 2,
            height: '100%',
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: '12px',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              mb: 1,
            }}
          >
            <CalendarTodayIcon sx={{ mr: 1, color: 'text.secondary' }} />
            <Typography variant="subtitle2" color="text.secondary">
              {t('imageDetailModal.date')}
            </Typography>
          </Box>
          <Typography variant="body1" sx={{ fontWeight: 500 }}>
            {captureDate ? new Date(captureDate).toLocaleString('en-GB') : '-'}
          </Typography>
        </Paper>
      </Grid>

      <Grid item xs={12} sm={6} md={3}>
        <Paper
          elevation={0}
          sx={{
            p: 2,
            height: '100%',
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: '12px',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              mb: 1,
            }}
          >
            <AspectRatioIcon sx={{ mr: 1, color: 'text.secondary' }} />
            <Typography variant="subtitle2" color="text.secondary">
              {t('imageDetailModal.resolution')}
            </Typography>
          </Box>
          <Typography variant="body1" sx={{ fontWeight: 500 }}>
            {imageSize
              ? `${imageSize.width} × ${imageSize.height} px`
              : 'Loading...'}
          </Typography>
        </Paper>
      </Grid>

      <Grid item xs={12} sm={6} md={3}>
        <Paper
          elevation={0}
          sx={{
            p: 2,
            height: '100%',
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: '12px',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              mb: 1,
            }}
          >
            <GridViewIcon sx={{ mr: 1, color: 'text.secondary' }} />
            <Typography variant="subtitle2" color="text.secondary">
              {t('imageDetailModal.gridPosition')}
            </Typography>
          </Box>
          <Typography variant="body1" sx={{ fontWeight: 500 }}>
            Row{' '}
            {position
              ? `${position.row + 1} - Column ${position.col + 1}`
              : '-'}
          </Typography>
        </Paper>
      </Grid>
    </Grid>
  );
};

export default ImageMetadataGrid;
