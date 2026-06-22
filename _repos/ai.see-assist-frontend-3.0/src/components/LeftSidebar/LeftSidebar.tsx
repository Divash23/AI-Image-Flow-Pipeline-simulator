import React from 'react';
import './LeftSidebar.css';

interface LeftSidebarProps {
  showAISegmentation: boolean;
  showHumanOverlay: boolean;
  onToggleAISegmentation: () => void;
  onToggleHumanOverlay: () => void;
}

/**
 * Left sidebar: AI/Manual overlay toggles removed (functionality only in bottom bar).
 * Props kept for API compatibility with HMILayout; collapse toggle still works.
 */
const LeftSidebar: React.FC<LeftSidebarProps> = () => {
  return (
    <div className="left-sidebar" data-component-name="LeftSidebar">
      <div className="sidebar-spacer" />
    </div>
  );
};

export default LeftSidebar;
