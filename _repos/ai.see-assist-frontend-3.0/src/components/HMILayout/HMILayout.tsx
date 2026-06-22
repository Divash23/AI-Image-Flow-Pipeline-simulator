/**
 * HMI Layout Component
 *
 * Keyboard Shortcuts:
 * - H: Toggle History Drawer (expand/collapse)
 * - F: Toggle History Filters
 * - A: Toggle AI Segmentation overlay
 * - M: Toggle Manual annotations overlay
 * - [: Toggle Left Sidebar (backup/custom area)
 * - ]: Toggle Right Sidebar
 * - ESC: Close History Drawer or Filters
 * - Arrow Up/Down: Navigate history table rows (when table is focused)
 * - Enter/Space: Select history row (when table is focused)
 */
import React, { useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { Header } from '../header/Header';
import { StorageBanner } from '../shared/StorageBanner/StorageBanner';
import LeftSidebar from '../LeftSidebar/LeftSidebar';
import RightSidebar from '../RightSidebar/RightSidebar';
import BottomControlBar from '../BottomControlBar/BottomControlBar';
import HistoryDrawer from '../HistoryDrawer/HistoryDrawer';
import MainImageView from '../MainImageView/MainImageView';
import { NavFilterMode } from '../../utils/imageNavigation';
import './HMILayout.css';

const HMILayout: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // State management
  const [selectedCaptureId, setSelectedCaptureId] = useState<
    string | undefined
  >(undefined);
  const [showHumanOverlay, setShowHumanOverlay] = useState<boolean>(true);
  const [showAISegmentation, setShowAISegmentation] = useState<boolean>(true);
  const aiDefectFilter = false;
  // Start collapsed for cleaner initial view
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] =
    useState<boolean>(false);
  const [showHistoryFilters, setShowHistoryFilters] = useState(false);

  // Collapsible sidebars — left is backup/custom area (empty, openable)
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useState(false);
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState(true);

  // Navigation filter mode for BottomControlBar (mutually exclusive)
  // Initialize from URL on mount
  const getInitialNavFilterMode = (): NavFilterMode => {
    const navFilter = searchParams.get('navFilter');
    if (
      navFilter === 'defect' ||
      navFilter === 'aiOnly' ||
      navFilter === 'manual'
    ) {
      return navFilter;
    }
    return 'none';
  };

  const [navFilterMode, setNavFilterMode] = useState<NavFilterMode>(
    getInitialNavFilterMode
  );

  // Fullscreen state — lifted from CameraGrid to share with BottomControlBar
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleCaptureIdChange = useCallback((captureId: string | undefined) => {
    setSelectedCaptureId(captureId);
  }, []);

  const toggleHistoryDrawer = useCallback(() => {
    setIsHistoryDrawerOpen(prev => !prev);
  }, []);

  const toggleHistoryFilters = useCallback(() => {
    setShowHistoryFilters(prev => !prev);
  }, []);

  const toggleHumanOverlay = useCallback(() => {
    setShowHumanOverlay(prev => !prev);
  }, []);

  const toggleAISegmentation = useCallback(() => {
    setShowAISegmentation(prev => !prev);
  }, []);

  const toggleNavFilterMode = useCallback(
    (mode: NavFilterMode) => {
      const newMode = navFilterMode === mode ? 'none' : mode;
      setNavFilterMode(newMode);

      // Update URL parameter
      const newParams = new URLSearchParams(searchParams);
      if (newMode === 'none') {
        newParams.delete('navFilter');
      } else {
        newParams.set('navFilter', newMode);
      }
      setSearchParams(newParams, { replace: true });
    },
    [navFilterMode, searchParams, setSearchParams]
  );

  const toggleRightSidebar = useCallback(() => {
    setRightSidebarCollapsed(prev => !prev);
  }, []);

  const toggleLeftSidebar = useCallback(() => {
    setLeftSidebarCollapsed(prev => !prev);
  }, []);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen(prev => !prev);
  }, []);

  // Keyboard navigation handler
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore if user is typing in an input field
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      switch (event.key) {
        case 'h':
        case 'H':
          // Toggle history drawer (H key)
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            toggleHistoryDrawer();
          }
          break;

        case 'f':
        case 'F':
          // Toggle history filters (F key)
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            toggleHistoryFilters();
          }
          break;

        case 'a':
        case 'A':
          // Toggle AI segmentation (A key)
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            toggleAISegmentation();
          }
          break;

        case 'm':
        case 'M':
          // Toggle manual overlay (M key)
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            toggleHumanOverlay();
          }
          break;

        case '[':
          // Toggle left sidebar (backup/custom area)
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            toggleLeftSidebar();
          }
          break;

        case ']':
          // Toggle right sidebar
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            toggleRightSidebar();
          }
          break;

        case 'Escape':
          // Close history drawer and filters on Escape
          if (isHistoryDrawerOpen) {
            event.preventDefault();
            toggleHistoryDrawer();
          } else if (showHistoryFilters) {
            event.preventDefault();
            toggleHistoryFilters();
          }
          break;

        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    isHistoryDrawerOpen,
    showHistoryFilters,
    toggleHistoryDrawer,
    toggleHistoryFilters,
    toggleAISegmentation,
    toggleHumanOverlay,
    toggleLeftSidebar,
    toggleRightSidebar,
  ]);

  return (
    <div
      className={`hmi-layout ${leftSidebarCollapsed ? 'left-collapsed' : ''} ${rightSidebarCollapsed ? 'right-collapsed' : ''}`}
      data-component-name="HMILayout"
    >
      {/* Header */}
      <div className="hmi-header animate-slide-down stagger-1">
        <StorageBanner />
        <Header />
      </div>

      {/* Left Sidebar - Overlay Toggles */}
      <div className="hmi-left-sidebar animate-slide-in-left stagger-2">
        <LeftSidebar
          showAISegmentation={showAISegmentation}
          showHumanOverlay={showHumanOverlay}
          onToggleAISegmentation={toggleAISegmentation}
          onToggleHumanOverlay={toggleHumanOverlay}
        />
      </div>

      {/* Main Image Area */}
      <div className="hmi-main-content animate-fade-in stagger-2">
        <MainImageView
          selectedCaptureId={selectedCaptureId}
          showHumanOverlay={showHumanOverlay}
          showAISegmentation={showAISegmentation}
          aiDefectFilter={aiDefectFilter}
          onCaptureIdChange={handleCaptureIdChange}
          onToggleAISegmentation={toggleAISegmentation}
          onToggleHumanOverlay={toggleHumanOverlay}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
        />
        <button
          className={`sidebar-collapse-toggle left ${leftSidebarCollapsed ? 'collapsed' : ''}`}
          onClick={toggleLeftSidebar}
          aria-label={
            leftSidebarCollapsed
              ? 'Expand left sidebar'
              : 'Collapse left sidebar'
          }
        >
          {leftSidebarCollapsed ? (
            <ChevronRightRoundedIcon />
          ) : (
            <ChevronLeftRoundedIcon />
          )}
        </button>
        <button
          className={`sidebar-collapse-toggle right ${rightSidebarCollapsed ? 'collapsed' : ''}`}
          onClick={toggleRightSidebar}
          aria-label={
            rightSidebarCollapsed
              ? 'Expand right sidebar'
              : 'Collapse right sidebar'
          }
        >
          {rightSidebarCollapsed ? (
            <ChevronLeftRoundedIcon />
          ) : (
            <ChevronRightRoundedIcon />
          )}
        </button>
      </div>

      {/* Right Sidebar - Camera Selection */}
      <div className="hmi-right-sidebar animate-slide-in-right stagger-3">
        <RightSidebar
          selectedCaptureId={selectedCaptureId}
          onCaptureIdChange={handleCaptureIdChange}
          aiDefectFilter={aiDefectFilter}
        />
      </div>

      {/* Control Bar (Zone A) — above History Bar */}
      <div className="hmi-bottom-bar animate-slide-up stagger-4">
        <BottomControlBar
          selectedCaptureId={selectedCaptureId}
          onCaptureIdChange={handleCaptureIdChange}
          navFilterMode={navFilterMode}
          onToggleNavFilterMode={toggleNavFilterMode}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          showAISegmentation={showAISegmentation}
          showHumanOverlay={showHumanOverlay}
          onToggleAISegmentation={toggleAISegmentation}
          onToggleHumanOverlay={toggleHumanOverlay}
        />
      </div>

      {/* History Bar (Zone B) — bottommost row, anchors the UI */}
      <div className="hmi-history-drawer animate-slide-up stagger-5">
        <HistoryDrawer
          isOpen={isHistoryDrawerOpen}
          onToggle={toggleHistoryDrawer}
          showFilters={showHistoryFilters}
          onToggleFilters={toggleHistoryFilters}
        />
      </div>
    </div>
  );
};

export default HMILayout;
