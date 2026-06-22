import React from 'react';
import { Box, Chip, IconButton, Paper, Typography } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useTranslation } from 'react-i18next';

interface DefectChipSectionProps {
  title: string;
  defectTypes: string[];
  isVisible: boolean;
  onToggleVisibility: () => void;
  getChipStyle?: (defectType: string) => React.CSSProperties;
  emptyLabel?: string;
}

/**
 * Displays a section of defect type chips with visibility toggle.
 * Used by ImageDetailModal to show human and AI classifications.
 */
export const DefectChipSection: React.FC<DefectChipSectionProps> = ({
  title,
  defectTypes,
  isVisible,
  onToggleVisibility,
  getChipStyle,
  emptyLabel,
}) => {
  const { t } = useTranslation();

  return (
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
          justifyContent: 'space-between',
          mb: 2,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <IconButton size="small" onClick={onToggleVisibility} sx={{ mr: 1 }}>
            {isVisible ? (
              <VisibilityIcon fontSize="small" />
            ) : (
              <VisibilityOffIcon fontSize="small" />
            )}
          </IconButton>
          <Typography
            variant="subtitle2"
            color="text.secondary"
            sx={{ fontWeight: 500 }}
          >
            {t(title)}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {defectTypes.length > 0 ? (
          defectTypes.map((defectType, index) => (
            <Chip
              key={`${defectType}-${index}`}
              label={defectType}
              sx={{
                ...(getChipStyle?.(defectType) || {}),
                height: '28px',
                '& .MuiChip-label': {
                  px: 1.5,
                },
              }}
            />
          ))
        ) : emptyLabel ? (
          <Chip
            label={emptyLabel}
            sx={{
              height: '28px',
              backgroundColor: 'rgba(76, 175, 80, 0.1)',
              color: '#4CAF50',
              '& .MuiChip-label': {
                px: 1.5,
              },
            }}
          />
        ) : null}
      </Box>
    </Paper>
  );
};

export default DefectChipSection;
