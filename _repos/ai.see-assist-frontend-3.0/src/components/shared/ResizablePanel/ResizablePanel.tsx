import React, { useState, ReactNode, useEffect } from 'react';

import './ResizablePanel.css';
import { queryClient } from '../../../main';
import { MAIN_SIZE } from '../../../constants/constants';

interface ResizablePanelProps {
  initialSize: number;
  children: ReactNode[];
  minSize: number;
}

const ResizablePanel: React.FC<ResizablePanelProps> = ({
  initialSize,
  children,
  minSize,
}) => {
  const [size, setSize] = useState(initialSize);

  useEffect(() => {
    queryClient.setQueryData([MAIN_SIZE], size);
  }, [size]);

  const startResize = (event: React.MouseEvent) => {
    event.preventDefault();
    const startX = event.clientX;
    const initSize = size;

    const onResize = (moveEvent: MouseEvent) => {
      const currentX = moveEvent.clientX;
      const deltaX = currentX - startX;
      const newSize = initSize + (deltaX / window.innerWidth) * 100;
      setSize(Math.max(minSize, Math.min(75, newSize)));
    };

    const stopResize = () => {
      document.removeEventListener('mousemove', onResize);
      document.removeEventListener('mouseup', stopResize);
    };

    document.addEventListener('mousemove', onResize);
    document.addEventListener('mouseup', stopResize);
  };

  return (
    <div className="app-container">
      <div style={{ width: `${size}%` }}>{children[0]}</div>

      <div style={{ display: 'flex', alignItems: 'center' }}>
        <div onMouseDown={startResize} className="resize-stick" />
      </div>

      <div
        style={{
          flex: 1,
          overflow: 'auto',
          background: 'white',
          borderRadius: '20px',
          padding: '20px',
        }}
      >
        {children[1]}
      </div>
    </div>
  );
};

export default ResizablePanel;
