import React from 'react';
import { Box, Button, Paper, Typography } from '@mui/material';
import { ImageResultLabel } from '../../../types/imageResult.interface';

interface PolygonActionPopupProps {
  label: ImageResultLabel;
  position: { x: number; y: number };
  onDismiss: (label: ImageResultLabel) => void;
  onReclassify: (label: ImageResultLabel) => void;
  onAddAnotherDefect?: () => void;
  onClose: () => void;
}

export const PolygonActionPopup: React.FC<PolygonActionPopupProps> = ({
  label,
  position,
  onDismiss,
  onReclassify,
  onAddAnotherDefect,
  // onClose is available for future use (e.g., adding a close button)
}) => {
  // Calculate position to avoid screen edge overflow
  const popupWidth = onAddAnotherDefect ? 220 : 200;
  const popupHeight = onAddAnotherDefect ? 185 : 120;
  const margin = 10;

  let left = position.x + 20;
  let top = position.y;

  // Adjust if would overflow right edge
  if (left + popupWidth > window.innerWidth - margin) {
    left = position.x - popupWidth - 20;
  }

  // Adjust if would overflow bottom edge
  if (top + popupHeight / 2 > window.innerHeight - margin) {
    top = window.innerHeight - margin - popupHeight / 2;
  }

  // Adjust if would overflow top edge
  if (top - popupHeight / 2 < margin) {
    top = margin + popupHeight / 2;
  }

  return (
    <Box
      sx={{
        position: 'fixed',
        left: `${left}px`,
        top: `${top}px`,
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
        <Typography
          variant="subtitle2"
          sx={{ mb: 1.5, fontWeight: 600, color: 'var(--text-primary)' }}
        >
          {label.label}
        </Typography>
        <Typography
          variant="body2"
          sx={{ mb: 2, color: 'var(--text-secondary)' }}
        >
          Confidence: {Math.round(label.confidence * 100)}%
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Button
            variant="outlined"
            fullWidth
            onClick={() => onDismiss(label)}
            sx={{
              minHeight: '44px',
              justifyContent: 'flex-start',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
              '&:hover': {
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-hover)',
              },
            }}
          >
            No Defect
          </Button>
          <Button
            variant="contained"
            fullWidth
            onClick={() => onReclassify(label)}
            sx={{
              minHeight: '44px',
              justifyContent: 'flex-start',
              backgroundColor: 'var(--accent-primary)',
              '&:hover': {
                backgroundColor: 'var(--accent-hover)',
              },
            }}
          >
            Other Defect
          </Button>
          {onAddAnotherDefect && (
            <Button
              variant="outlined"
              fullWidth
              onClick={onAddAnotherDefect}
              sx={{
                minHeight: '44px',
                justifyContent: 'flex-start',
                whiteSpace: 'nowrap',
                borderColor: '#4caf50',
                color: '#4caf50',
                '&:hover': {
                  borderColor: '#4caf50',
                  backgroundColor: 'rgba(76,175,80,0.08)',
                },
              }}
            >
              Add Another Defect
            </Button>
          )}
        </Box>
      </Paper>
    </Box>
  );
};
