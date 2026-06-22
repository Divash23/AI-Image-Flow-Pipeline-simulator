import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Chip,
  IconButton,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import { UpdateManualLabel } from '../../../types/updateInspection.interface';
import { ImageInterface } from '../../../types/imageResult.interface';
import { useConfig } from '../../../hooks/useConfig';
import {
  useUpdateManualLabel,
  useDeleteManualLabel,
} from '../../../queries/manualInspection.query';
import {
  useHiddenLabels,
  useConfigHubRedisPayload,
} from '../../../queries/configHub.query';

interface AnnotationProp {
  current: ImageInterface | undefined;
  addPin: () => void;
  pinPosition?: { x: number; y: number } | null;
  onAnnotationSuccess: (defect: UpdateManualLabel) => void;
  humanDefects: UpdateManualLabel[];
  onDeleteSuccess: (deletedDefectId: number) => void;
  onClose: () => void;
}

const AnnotationBox: React.FC<AnnotationProp> = ({
  current,
  addPin,
  pinPosition,
  onAnnotationSuccess,
  humanDefects,
  onDeleteSuccess,
  onClose,
}) => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState('');
  const [activeLabelIndex, setActiveLabelIndex] = useState('');
  const [selectedDefectType, setSelectedDefectType] = useState<string>('');
  const [defectToDelete, setDefectToDelete] =
    useState<UpdateManualLabel | null>(null);

  const { getDefectBackgroundColor, getDefectTextColor, getHumanDefectTypes } =
    useConfig();
  const { data: hiddenLabels = [], isLoading: isLoadingHidden } =
    useHiddenLabels();
  const { data: redisPayload } = useConfigHubRedisPayload(true);

  // Use labels from config hub if available, otherwise fall back to static config
  const configHubLabels = redisPayload?.labels
    ? Object.values(redisPayload.labels)
    : null;
  const humanDefectTypes = (configHubLabels ?? getHumanDefectTypes()).filter(
    label => !hiddenLabels.includes(label)
  );

  useEffect(() => {
    if (pinPosition && humanDefects.length > 0) {
      // Find if there's a defect near the clicked position
      const radius = 20; // Detection radius in pixels
      const nearbyDefect = humanDefects.find(defect => {
        const defectX = defect.defectPoint.x;
        const defectY = defect.defectPoint.y;
        const distance = Math.sqrt(
          Math.pow(defectX - pinPosition.x, 2) +
            Math.pow(defectY - pinPosition.y, 2)
        );
        return distance <= radius;
      });

      if (nearbyDefect) {
        setDefectToDelete(nearbyDefect);
        setSelectedDefectType(nearbyDefect.defectPoint.defectClass);
        setActiveLabelIndex(nearbyDefect.defectPoint.defectClass);
        setInputValue(nearbyDefect.comments || '');
      } else {
        setDefectToDelete(null);
        setSelectedDefectType('');
        setActiveLabelIndex('');
        setInputValue('');
      }
    }
  }, [pinPosition, humanDefects]);

  const updateManualLabelQuery = useUpdateManualLabel({
    onSuccess: data => onAnnotationSuccess(data as UpdateManualLabel),
  });

  const deleteManualLabelQuery = useDeleteManualLabel({
    onSuccess: defectId => {
      onDeleteSuccess(defectId);
      addPin(); // Close the annotation box
    },
  });

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(event.target.value);
  };

  const handleClick = (event: React.MouseEvent) => {
    event.stopPropagation();
  };

  const handleButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    addPin();

    updateManualInspection();
  };

  const handleDeleteClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (defectToDelete?.id) {
      deleteManualLabelQuery.mutate(defectToDelete.id);
    }
  };

  const handleLabelClick = (defectClass: string) => {
    if (!defectToDelete) {
      setInputValue('');
      setActiveLabelIndex(defectClass);
      setSelectedDefectType(defectClass);
    }
  };

  const updateManualInspection = () => {
    if (current && selectedDefectType && pinPosition) {
      const manualInspectionData = {
        componentId: current.componentId,
        captureId: current.captureId,
        defectPoint: {
          x: pinPosition.x,
          y: pinPosition.y,
          defectClass: selectedDefectType,
        },
        comments: inputValue || '',
      };

      updateManualLabelQuery.mutate(manualInspectionData);
    }
  };

  return (
    <Paper
      elevation={3}
      onClick={handleClick}
      sx={{
        width: 280,
        backgroundColor: 'rgba(255, 255, 255, 0.98)',
        borderRadius: '12px',
        overflow: 'hidden',
      }}
    >
      <Box sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <Typography
            variant="subtitle2"
            sx={{ mb: 1.5, color: 'text.secondary', fontWeight: 500 }}
          >
            Select Defect Type
          </Typography>
          <IconButton
            sx={{
              backgroundColor: 'rgba(0, 0, 0, 0.4)',
              backdropFilter: 'blur(4px)',
              '&:hover': {
                backgroundColor: 'rgba(0, 0, 0, 0.6)',
              },
              color: 'white',
              height: '24px',
              width: '24px',
            }}
            onClick={onClose}
          >
            <CloseIcon sx={{ fontSize: '10px' }} />
          </IconButton>
        </Box>

        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            mb: 2,
            maxHeight: 120,
            overflowY: 'auto',
            '&::-webkit-scrollbar': {
              width: '6px',
            },
            '&::-webkit-scrollbar-track': {
              background: 'transparent',
            },
            '&::-webkit-scrollbar-thumb': {
              backgroundColor: 'rgba(0, 0, 0, 0.2)',
              borderRadius: '3px',
            },
          }}
        >
          {!isLoadingHidden &&
            humanDefectTypes &&
            humanDefectTypes
              .filter(defectClass => defectClass !== 'Ok')
              .map(defectClass => (
                <Chip
                  key={defectClass}
                  label={defectClass}
                  onClick={() => handleLabelClick(defectClass)}
                  disabled={!!defectToDelete}
                  sx={{
                    height: '28px',
                    backgroundColor:
                      defectClass === activeLabelIndex
                        ? `${getDefectBackgroundColor(defectClass) || '#FF4081'}`
                        : 'rgba(0, 0, 0, 0.08)',
                    color:
                      defectClass === activeLabelIndex
                        ? `${getDefectTextColor(defectClass) || 'white'}`
                        : 'rgba(0, 0, 0, 0.6)',
                    '&:hover': {
                      backgroundColor:
                        defectClass === activeLabelIndex
                          ? `${getDefectBackgroundColor(defectClass) || '#FF4081'}`
                          : 'rgba(0, 0, 0, 0.12)',
                    },
                    '&.Mui-disabled': {
                      opacity: 0.6,
                      backgroundColor: 'rgba(0, 0, 0, 0.08)',
                    },
                  }}
                />
              ))}
        </Box>

        <TextField
          fullWidth
          size="small"
          value={inputValue}
          onChange={handleInputChange}
          placeholder={t('common.addComment')}
          disabled={!!defectToDelete}
          sx={{
            mb: 2,
            '& .MuiOutlinedInput-root': {
              backgroundColor: 'rgba(0, 0, 0, 0.02)',
              '&.Mui-disabled': {
                backgroundColor: 'rgba(0, 0, 0, 0.04)',
              },
            },
          }}
        />

        <Box
          sx={{
            display: 'flex',
            gap: 1,
            '& .MuiButton-root': {
              flex: 1,
              py: 1,
              px: 2,
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '0.875rem',
              boxShadow: 'none',
              transition: 'all 0.2s ease-in-out',
            },
          }}
        >
          <Button
            variant="outlined"
            onClick={handleDeleteClick}
            disabled={!defectToDelete}
            startIcon={<DeleteOutlineIcon />}
            sx={{
              borderColor: 'rgba(211, 47, 47, 0.5)',
              color: 'rgb(211, 47, 47)',
              backgroundColor: 'rgba(211, 47, 47, 0.04)',
              '&:hover': {
                borderColor: 'rgb(211, 47, 47)',
                backgroundColor: 'rgba(211, 47, 47, 0.08)',
                boxShadow: 'none',
              },
              '&.Mui-disabled': {
                backgroundColor: 'rgba(0, 0, 0, 0.04)',
                borderColor: 'rgba(0, 0, 0, 0.12)',
                color: 'rgba(0, 0, 0, 0.26)',
              },
            }}
          >
            Delete
          </Button>
          <Button
            variant="contained"
            onClick={handleButtonClick}
            disabled={!selectedDefectType || !!defectToDelete}
            endIcon={<AddIcon />}
            sx={{
              background: selectedDefectType
                ? `linear-gradient(45deg, ${getDefectBackgroundColor(selectedDefectType) || '#2196F3'} 30%, ${getDefectBackgroundColor(selectedDefectType) || '#21CBF3'} 90%)`
                : 'linear-gradient(45deg, #2196F3 30%, #21CBF3 90%)',
              color: getDefectTextColor(selectedDefectType) || 'white',
              '&:hover': {
                background: selectedDefectType
                  ? `linear-gradient(45deg, ${getDefectBackgroundColor(selectedDefectType) || '#1976D2'} 30%, ${getDefectBackgroundColor(selectedDefectType) || '#00B4D8'} 90%)`
                  : 'linear-gradient(45deg, #1976D2 30%, #00B4D8 90%)',
                boxShadow: 'none',
              },
              '&.Mui-disabled': {
                background: 'rgba(0, 0, 0, 0.12)',
                color: 'rgba(0, 0, 0, 0.26)',
              },
            }}
          >
            Add
          </Button>
        </Box>
      </Box>
    </Paper>
  );
};

export default AnnotationBox;
