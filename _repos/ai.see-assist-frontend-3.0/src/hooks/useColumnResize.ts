import { useState, useRef, useEffect, RefObject } from 'react';

const STORAGE_KEY = 'historyDrawer.colWidths';

const DEFAULT_COL_WIDTHS = {
  time: 130,
  id: 170,
  sequence: 130,
  status: 70,
  aiDefects: 160,
  manualDefects: 160,
};

const MIN_COL_WIDTHS = {
  time: 80,
  id: 80,
  sequence: 60,
  status: 50,
  aiDefects: 90,
  manualDefects: 90,
};

export type ColKey = keyof typeof DEFAULT_COL_WIDTHS;

const FIXED_COL_KEYS: ColKey[] = [
  'time',
  'id',
  'sequence',
  'status',
  'aiDefects',
];

function loadColWidths(): typeof DEFAULT_COL_WIDTHS {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return DEFAULT_COL_WIDTHS;
    }
    const parsed = JSON.parse(stored);
    // Validate all keys exist and are numbers, fall back to default per key
    return {
      time:
        typeof parsed.time === 'number' ? parsed.time : DEFAULT_COL_WIDTHS.time,
      id: typeof parsed.id === 'number' ? parsed.id : DEFAULT_COL_WIDTHS.id,
      sequence:
        typeof parsed.sequence === 'number'
          ? parsed.sequence
          : DEFAULT_COL_WIDTHS.sequence,
      status:
        typeof parsed.status === 'number'
          ? parsed.status
          : DEFAULT_COL_WIDTHS.status,
      aiDefects:
        typeof parsed.aiDefects === 'number'
          ? parsed.aiDefects
          : DEFAULT_COL_WIDTHS.aiDefects,
      manualDefects:
        typeof parsed.manualDefects === 'number'
          ? parsed.manualDefects
          : DEFAULT_COL_WIDTHS.manualDefects,
    };
  } catch {
    return DEFAULT_COL_WIDTHS;
  }
}

function saveColWidths(widths: typeof DEFAULT_COL_WIDTHS) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(widths));
  } catch {
    // localStorage unavailable — silently ignore
  }
}

interface UseColumnResizeOptions {
  isOpen: boolean;
  drawerContentRef: RefObject<HTMLDivElement>;
}

export function useColumnResize({
  isOpen,
  drawerContentRef,
}: UseColumnResizeOptions) {
  const [colWidths, setColWidths] = useState(loadColWidths);
  const thRefs = useRef<Record<string, HTMLTableCellElement | null>>({});
  const tableRef = useRef<HTMLTableElement>(null);

  // Recalculate manualDefects width when drawer opens to fill remaining space
  useEffect(() => {
    if (!isOpen || !drawerContentRef.current) {
      return;
    }
    const containerWidth = drawerContentRef.current.clientWidth;
    const fixedSum =
      colWidths.time +
      colWidths.id +
      colWidths.sequence +
      colWidths.status +
      colWidths.aiDefects;
    setColWidths(prev => ({
      ...prev,
      manualDefects: Math.max(
        MIN_COL_WIDTHS.manualDefects,
        containerWidth - fixedSum
      ),
    }));
  }, [isOpen]);

  const handleColResizeMouseDown = (e: React.MouseEvent, col: ColKey) => {
    e.preventDefault();
    e.stopPropagation();

    const th = thRefs.current[col];
    if (!th) {
      return;
    }

    const startX = e.clientX;
    const startWidth = th.offsetWidth;
    let currentWidth = startWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      currentWidth = Math.max(MIN_COL_WIDTHS[col], startWidth + delta);
      th.style.width = `${currentWidth}px`;

      if (tableRef.current) {
        const otherCols = FIXED_COL_KEYS.filter(k => k !== col).reduce(
          (sum, k) => sum + (thRefs.current[k]?.offsetWidth ?? 0),
          0
        );
        const manualW =
          thRefs.current['manualDefects']?.offsetWidth ??
          MIN_COL_WIDTHS.manualDefects;
        tableRef.current.style.minWidth = `${currentWidth + otherCols + manualW}px`;
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setColWidths(prev => {
        const updated = { ...prev, [col]: currentWidth };
        saveColWidths(updated);
        return updated;
      });
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  return {
    colWidths,
    thRefs,
    tableRef,
    handleColResizeMouseDown,
  };
}
