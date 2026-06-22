import React from 'react';
import { Box, Chip, Paper, Typography, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useConfig } from '../../../hooks/useConfig';
import { useHiddenLabels } from '../../../queries/configHub.query';

interface DefectClassSelectorProps {
  position: { x: number; y: number };
  excludeClass?: string; // Current class to exclude from options
  onSelect: (defectClass: string) => void;
  onClose: () => void;
}

export const DefectClassSelector: React.FC<DefectClassSelectorProps> = ({
  position,
  excludeClass,
  onSelect,
  onClose,
}) => {
  const { getHumanDefectTypes, getDefectBackgroundColor, getDefectTextColor } =
    useConfig();
  const { data: hiddenLabels = [] } = useHiddenLabels();
  const defectTypes = getHumanDefectTypes().filter(
    label => !hiddenLabels.includes(label)
  );

  // Filter out 'Ok' and current class
  const availableTypes = defectTypes.filter(
    type => type !== 'Ok' && type !== excludeClass
  );

  // Calculate position to avoid overflow
  const popupWidth = 280;
  const margin = 10;

  let left = position.x + 20;
  if (left + popupWidth > window.innerWidth - margin) {
    left = position.x - popupWidth - 20;
  }

  return (
    <Box
      sx={{
        position: 'fixed',
        left: `${left}px`,
        top: `${position.y}px`,
        transform: 'translate(0, -50%)',
        zIndex: 1100,
      }}
      onClick={e => e.stopPropagation()}
    >
      <Paper
        elevation={4}
        sx={{
          width: popupWidth,
          p: 2,
          borderRadius: '12px',
          backgroundColor: 'var(--bg-elevated)',
          border: '1px solid var(--border-default)',
          boxShadow: '0 10px 25px rgba(0, 0, 0, 0.4)',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: 2,
          }}
        >
          <Typography
            variant="subtitle2"
            sx={{ fontWeight: 600, color: 'var(--text-primary)' }}
          >
            Select Defect Type
          </Typography>
          <IconButton
            size="small"
            onClick={onClose}
            sx={{
              color: 'var(--text-muted)',
              '&:hover': {
                color: 'var(--text-primary)',
                backgroundColor: 'var(--bg-hover)',
              },
            }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {availableTypes.map(defectClass => (
            <Chip
              key={defectClass}
              label={defectClass}
              onClick={() => onSelect(defectClass)}
              sx={{
                minHeight: '44px',
                backgroundColor: getDefectBackgroundColor(defectClass),
                color: getDefectTextColor(defectClass),
                '&:hover': {
                  backgroundColor: getDefectBackgroundColor(defectClass),
                  filter: 'brightness(0.95)',
                },
              }}
            />
          ))}
        </Box>
      </Paper>
    </Box>
  );
};
