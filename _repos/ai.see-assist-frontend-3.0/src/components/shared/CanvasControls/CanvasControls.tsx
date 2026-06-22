import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tooltip } from '@mui/material';
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded';
import FullscreenExitRoundedIcon from '@mui/icons-material/FullscreenExitRounded';
import ZoomOutMapRoundedIcon from '@mui/icons-material/ZoomOutMapRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import DrawRoundedIcon from '@mui/icons-material/DrawRounded';
import './CanvasControls.css';

interface CanvasControlsProps {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onReset?: () => void;
  showReset?: boolean;
  showAISegmentation?: boolean;
  showHumanOverlay?: boolean;
  onToggleAISegmentation?: () => void;
  onToggleHumanOverlay?: () => void;
}

/**
 * Floating glass-pill controls for canvas views.
 * Contains: fullscreen, fit-to-view, AI overlay toggle, manual overlay toggle.
 *
 * Keyboard shortcuts (handled by HMILayout):
 * - A: Toggle AI overlay
 * - M: Toggle manual overlay
 */
export const CanvasControls: React.FC<CanvasControlsProps> = ({
  isFullscreen,
  onToggleFullscreen,
  onReset,
  showReset = true,
  showAISegmentation,
  showHumanOverlay,
  onToggleAISegmentation,
  onToggleHumanOverlay,
}) => {
  const { t } = useTranslation();

  const hasOverlayControls = onToggleAISegmentation || onToggleHumanOverlay;

  return (
    <div className="canvas-controls-container">
      <Tooltip
        title={
          isFullscreen ? t('header.exitFullscreen') : t('header.fullscreen')
        }
        slotProps={{
          popper: { style: { zIndex: 10000 } },
          tooltip: { className: 'canvas-control-tooltip' },
        }}
      >
        <button
          onClick={onToggleFullscreen}
          className="canvas-control-button primary"
          aria-label={
            isFullscreen ? t('header.exitFullscreen') : t('header.fullscreen')
          }
        >
          {isFullscreen ? (
            <FullscreenExitRoundedIcon />
          ) : (
            <FullscreenRoundedIcon />
          )}
        </button>
      </Tooltip>

      {showReset && onReset && (
        <Tooltip
          title={t('imageGrid.resetDoubleClick')}
          slotProps={{
            popper: { style: { zIndex: 10000 } },
            tooltip: { className: 'canvas-control-tooltip' },
          }}
        >
          <button
            onClick={onReset}
            className="canvas-control-button"
            aria-label={t('imageGrid.resetDoubleClick')}
          >
            <ZoomOutMapRoundedIcon />
          </button>
        </Tooltip>
      )}

      {hasOverlayControls && <span className="controls-divider" />}

      {onToggleAISegmentation && (
        <Tooltip
          title={showAISegmentation ? 'Hide AI overlay' : 'Show AI overlay'}
          slotProps={{
            popper: { style: { zIndex: 10000 } },
            tooltip: { className: 'canvas-control-tooltip' },
          }}
        >
          <button
            onClick={onToggleAISegmentation}
            className={`canvas-control-button ${showAISegmentation ? 'active' : ''}`}
            aria-label={
              showAISegmentation ? 'Hide AI overlay' : 'Show AI overlay'
            }
          >
            {showAISegmentation ? (
              <VisibilityRoundedIcon />
            ) : (
              <VisibilityOffRoundedIcon />
            )}
          </button>
        </Tooltip>
      )}

      {onToggleHumanOverlay && (
        <Tooltip
          title={
            showHumanOverlay
              ? 'Hide manual annotations'
              : 'Show manual annotations'
          }
          slotProps={{
            popper: { style: { zIndex: 10000 } },
            tooltip: { className: 'canvas-control-tooltip' },
          }}
        >
          <button
            onClick={onToggleHumanOverlay}
            className={`canvas-control-button ${showHumanOverlay ? 'active' : ''}`}
            aria-label={
              showHumanOverlay
                ? 'Hide manual annotations'
                : 'Show manual annotations'
            }
          >
            <DrawRoundedIcon />
          </button>
        </Tooltip>
      )}
    </div>
  );
};

export default CanvasControls;
