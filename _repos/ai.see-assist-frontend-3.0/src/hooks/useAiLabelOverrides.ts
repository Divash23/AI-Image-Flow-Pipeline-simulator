import { useState, useCallback } from 'react';
import { ImageResultLabel } from '../types/imageResult.interface';
import {
  useDismissLabel,
  useReclassifyLabel,
  useUndoLabelCorrection,
  useUpdateCloneLabel,
} from '../queries/labelOverride.query';

export interface UseAiLabelOverridesOptions {
  /** Called when dismiss succeeds with the cloned label */
  onDismissSuccess?: (clonedLabel: ImageResultLabel) => void;
  /** Called when reclassify succeeds with the cloned label */
  onReclassifySuccess?: (clonedLabel: ImageResultLabel) => void;
  /** Called when undo succeeds with the deleted label ID and original label ID */
  onUndoSuccess?: (deletedLabelId: number, originalLabelId: number) => void;
  /** Called when update clone succeeds with the updated label */
  onUpdateCloneSuccess?: (updatedLabel: ImageResultLabel) => void;
  /** Called on any error */
  onError?: (message: string) => void;
}

export interface UseAiLabelOverridesReturn {
  // State
  selectedAiLabel: ImageResultLabel | null;
  setSelectedAiLabel: (label: ImageResultLabel | null) => void;
  selectedClonedLabel: ImageResultLabel | null;
  setSelectedClonedLabel: (label: ImageResultLabel | null) => void;
  showPolygonPopup: boolean;
  setShowPolygonPopup: (show: boolean) => void;
  showClassSelector: boolean;
  setShowClassSelector: (show: boolean) => void;
  showUndoPopup: boolean;
  setShowUndoPopup: (show: boolean) => void;

  // Derived - filters out labels that have been dismissed/reclassified
  filterClonedLabels: (
    predictedLabels: ImageResultLabel[],
    manualLabels: ImageResultLabel[]
  ) => ImageResultLabel[];

  // Derived - gets only cloned labels from manual result
  getClonedLabels: (manualLabels: ImageResultLabel[]) => ImageResultLabel[];

  // Handlers
  handleDismissLabel: (label: ImageResultLabel) => void;
  handleReclassifyClick: (label: ImageResultLabel) => void;
  handleClassSelect: (defectClass: string) => void;
  handleUndoCorrection: (label: ImageResultLabel) => void;
  handleClosePopups: () => void;
  // Handlers for corrected labels (re-reclassification)
  handleResetToAi: (label: ImageResultLabel) => void;
  handleDismissClonedLabel: (label: ImageResultLabel) => void;
  handleReclassifyClonedClick: (label: ImageResultLabel) => void;
}

/**
 * Hook for managing AI label override state and mutations.
 * Used by CameraGrid and ImageDetailModal for dismiss/reclassify functionality.
 */
export function useAiLabelOverrides(
  options: UseAiLabelOverridesOptions = {}
): UseAiLabelOverridesReturn {
  const {
    onDismissSuccess,
    onReclassifySuccess,
    onUndoSuccess,
    onUpdateCloneSuccess,
    onError,
  } = options;

  // State
  const [selectedAiLabel, setSelectedAiLabel] =
    useState<ImageResultLabel | null>(null);
  const [selectedClonedLabel, setSelectedClonedLabel] =
    useState<ImageResultLabel | null>(null);
  // Track label IDs that have been dismissed/reclassified (for optimistic updates)
  const [pendingClonedLabelIds, setPendingClonedLabelIds] = useState<
    Set<number>
  >(new Set());
  // Track cloned label IDs pending undo (for optimistic updates)
  const [pendingUndoLabelIds, setPendingUndoLabelIds] = useState<Set<number>>(
    new Set()
  );
  const [showPolygonPopup, setShowPolygonPopup] = useState(false);
  const [showClassSelector, setShowClassSelector] = useState(false);
  const [showUndoPopup, setShowUndoPopup] = useState(false);

  // Track original label ID for undo callback
  const [pendingUndoOriginalLabelId, setPendingUndoOriginalLabelId] = useState<
    number | null
  >(null);

  // Mutations
  const dismissLabelMutation = useDismissLabel({
    onSuccess: clonedLabel => {
      // Clear pending state and call success callback with cloned label
      setPendingClonedLabelIds(new Set());
      onDismissSuccess?.(clonedLabel);
    },
    onError: error => {
      // Revert optimistic update on error
      setPendingClonedLabelIds(new Set());
      onError?.('Failed to dismiss label');
      console.error('Failed to dismiss label:', error);
    },
  });

  const reclassifyLabelMutation = useReclassifyLabel({
    onSuccess: clonedLabel => {
      // Clear pending state and call success callback with cloned label
      setPendingClonedLabelIds(new Set());
      onReclassifySuccess?.(clonedLabel);
    },
    onError: error => {
      // Revert optimistic update on error
      setPendingClonedLabelIds(new Set());
      onError?.('Failed to reclassify label');
      console.error('Failed to reclassify label:', error);
    },
  });

  const undoLabelCorrectionMutation = useUndoLabelCorrection({
    onSuccess: (deletedLabelId: number) => {
      // Clear pending state and call success callback
      const originalLabelId = pendingUndoOriginalLabelId;
      setPendingUndoLabelIds(new Set());
      setPendingUndoOriginalLabelId(null);
      if (originalLabelId != null) {
        onUndoSuccess?.(deletedLabelId, originalLabelId);
      }
    },
    onError: error => {
      // Revert optimistic update on error
      setPendingUndoLabelIds(new Set());
      setPendingUndoOriginalLabelId(null);
      onError?.('Failed to undo label correction');
      console.error('Failed to undo label correction:', error);
    },
  });

  // Mutation for updating existing clone label (for re-reclassification)
  const updateCloneLabelMutation = useUpdateCloneLabel({
    onSuccess: updatedLabel => {
      setPendingClonedLabelIds(new Set());
      onUpdateCloneSuccess?.(updatedLabel);
    },
    onError: error => {
      setPendingClonedLabelIds(new Set());
      onError?.('Failed to update label');
      console.error('Failed to update clone label:', error);
    },
  });

  // Derived: Filter out predicted labels that have clones in manual result
  // Also filters based on pending optimistic updates
  const filterClonedLabels = useCallback(
    (
      predictedLabels: ImageResultLabel[],
      manualLabels: ImageResultLabel[]
    ): ImageResultLabel[] => {
      // Get IDs of predicted labels that have been cloned to manual result
      // Exclude clones that are pending undo
      const clonedOriginalIds = new Set(
        manualLabels
          .filter(
            l => l.originalLabelId != null && !pendingUndoLabelIds.has(l.id)
          )
          .map(l => l.originalLabelId!)
      );

      // Filter out labels that:
      // 1. Have been cloned (from server data)
      // 2. Are pending cloning (optimistic update)
      return predictedLabels.filter(
        label =>
          !clonedOriginalIds.has(label.id) &&
          !pendingClonedLabelIds.has(label.id)
      );
    },
    [pendingClonedLabelIds, pendingUndoLabelIds]
  );

  // Derived: Get cloned labels from manual result (labels that have originalLabelId)
  const getClonedLabels = useCallback(
    (manualLabels: ImageResultLabel[]): ImageResultLabel[] => {
      return manualLabels.filter(
        l => l.originalLabelId != null && !pendingUndoLabelIds.has(l.id)
      );
    },
    [pendingUndoLabelIds]
  );

  // Handler: Dismiss a label
  const handleDismissLabel = useCallback(
    (label: ImageResultLabel) => {
      // Optimistic update: mark label as pending clone
      setPendingClonedLabelIds(prev => new Set(prev).add(label.id));

      setShowPolygonPopup(false);
      setSelectedAiLabel(null);

      // Persist to backend
      dismissLabelMutation.mutate(label.id);
    },
    [dismissLabelMutation]
  );

  // Handler: Open class selector for reclassification
  const handleReclassifyClick = useCallback((_label: ImageResultLabel) => {
    setShowPolygonPopup(false);
    setShowClassSelector(true);
  }, []);

  // Handler: Apply reclassification (works for both new AI labels and existing clones)
  const handleClassSelect = useCallback(
    (defectClass: string) => {
      // Handle re-reclassification of existing clone
      if (selectedClonedLabel) {
        // Mark as pending update
        setPendingClonedLabelIds(prev =>
          new Set(prev).add(selectedClonedLabel.id)
        );

        setShowClassSelector(false);
        setSelectedClonedLabel(null);

        // Update the existing clone's label
        updateCloneLabelMutation.mutate({
          labelId: selectedClonedLabel.id,
          newLabel: defectClass,
        });
        return;
      }

      // Handle new reclassification from AI label
      if (!selectedAiLabel) {
        return;
      }

      // Optimistic update: mark label as pending clone
      setPendingClonedLabelIds(prev => new Set(prev).add(selectedAiLabel.id));

      setShowClassSelector(false);
      setSelectedAiLabel(null);

      // Persist to backend
      reclassifyLabelMutation.mutate({
        labelId: selectedAiLabel.id,
        newLabel: defectClass,
      });
    },
    [
      selectedAiLabel,
      selectedClonedLabel,
      reclassifyLabelMutation,
      updateCloneLabelMutation,
    ]
  );

  // Handler: Undo a label correction (delete the cloned label)
  const handleUndoCorrection = useCallback(
    (label: ImageResultLabel) => {
      // Optimistic update: mark label as pending undo
      setPendingUndoLabelIds(prev => new Set(prev).add(label.id));
      // Store original label ID for callback
      setPendingUndoOriginalLabelId(label.originalLabelId ?? null);

      setShowUndoPopup(false);
      setSelectedClonedLabel(null);

      // Delete the cloned label from backend
      undoLabelCorrectionMutation.mutate(label.id);
    },
    [undoLabelCorrectionMutation]
  );

  // Handler: Reset corrected label back to AI detection (same as undo)
  const handleResetToAi = useCallback(
    (label: ImageResultLabel) => {
      handleUndoCorrection(label);
    },
    [handleUndoCorrection]
  );

  // Handler: Change corrected label to dismissed (update clone to 'Ok')
  const handleDismissClonedLabel = useCallback(
    (label: ImageResultLabel) => {
      // Mark as pending update
      setPendingClonedLabelIds(prev => new Set(prev).add(label.id));

      setShowUndoPopup(false);
      setSelectedClonedLabel(null);

      // Update the clone's label to 'Ok'
      updateCloneLabelMutation.mutate({
        labelId: label.id,
        newLabel: 'Ok',
      });
    },
    [updateCloneLabelMutation]
  );

  // Handler: Open class selector for re-reclassifying a corrected label
  const handleReclassifyClonedClick = useCallback(
    (_label: ImageResultLabel) => {
      // Keep the cloned label selected but close undo popup and open class selector
      setShowUndoPopup(false);
      setShowClassSelector(true);
    },
    []
  );

  // Handler: Close all popups
  const handleClosePopups = useCallback(() => {
    setShowPolygonPopup(false);
    setShowClassSelector(false);
    setShowUndoPopup(false);
    setSelectedAiLabel(null);
    setSelectedClonedLabel(null);
  }, []);

  return {
    selectedAiLabel,
    setSelectedAiLabel,
    selectedClonedLabel,
    setSelectedClonedLabel,
    showPolygonPopup,
    setShowPolygonPopup,
    showClassSelector,
    setShowClassSelector,
    showUndoPopup,
    setShowUndoPopup,
    filterClonedLabels,
    getClonedLabels,
    handleDismissLabel,
    handleReclassifyClick,
    handleClassSelect,
    handleUndoCorrection,
    handleClosePopups,
    // Handlers for corrected labels (re-reclassification)
    handleResetToAi,
    handleDismissClonedLabel,
    handleReclassifyClonedClick,
  };
}
