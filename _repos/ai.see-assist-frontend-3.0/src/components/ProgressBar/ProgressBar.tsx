import React from 'react';
import './ProgressBar.css';

type ProgressBarProps = {
  progress: number;
};

const ProgressLine: React.FC<ProgressBarProps> = ({ progress }) => {
  return (
    <div className="progress-bar-container">
      <div
        className="progress-bar"
        style={{
          width: `${progress}%`,
        }}
      />
    </div>
  );
};

const ProgressBar: React.FC<ProgressBarProps> = ({ progress }) => {
  return (
    <div style={{ width: '100%' }}>
      <ProgressLine progress={progress} />
    </div>
  );
};

export default ProgressBar;
