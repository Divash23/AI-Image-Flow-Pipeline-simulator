import React from 'react';
import { Box, Button, Paper, Typography, Stack } from '@mui/material';
import { Replay, Block, Edit } from '@mui/icons-material';
import { ImageResultLabel } from '../../../types/imageResult.interface';

interface UndoCorrectionPopupProps {
  label: ImageResultLabel;
  position: { x: number; y: number };
  onReset: (label: ImageResultLabel) => void;
  onDismiss: (label: ImageResultLabel) => void;
  onReclassify: (label: ImageResultLabel) => void;
  onClose: () => void;
}

export const UndoCorrectionPopup: React.FC<UndoCorrectionPopupProps> = ({
  label,
  position,
  onReset,
  onDismiss,
  onReclassify,
  // onClose available for future use
}) => {
  // Calculate position to avoid screen edge overflow
  const popupWidth = 220;
  const popupHeight = 200;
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

  // Check if this is a dismissed label (label is 'Ok')
  const isDismissed = label.label === 'Ok';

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
          sx={{ mb: 0.5, fontWeight: 600, color: 'var(--text-primary)' }}
        >
          {isDismissed ? 'Dismissed' : label.label}
        </Typography>
        <Typography
          variant="body2"
          sx={{ mb: 2, color: 'var(--text-secondary)' }}
        >
          Manual correction
        </Typography>
        <Stack spacing={1}>
          <Button
            variant="outlined"
            fullWidth
            startIcon={<Replay />}
            onClick={() => onReset(label)}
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
            Reset to AI
          </Button>
          {!isDismissed && (
            <Button
              variant="outlined"
              fullWidth
              startIcon={<Block />}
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
          )}
          <Button
            variant="contained"
            fullWidth
            startIcon={<Edit />}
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
        </Stack>
      </Paper>
    </Box>
  );
};
