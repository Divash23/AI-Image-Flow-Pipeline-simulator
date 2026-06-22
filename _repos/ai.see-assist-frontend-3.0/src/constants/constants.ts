export const IMAGES_KEY = 'images';
export const THRESHOLD_KEY = 'threshold';

export const IS_DRAGGING = 'isDragging';

export const HEALTHCHECK = 'healthcheck';

export const IS_LIVE = 'isLive';

export const MAIN_SIZE = 'mainSize';

export const defectColorMap: { [key: string]: string } = {
  Scratch: '#FF98001A', // Orange with opacity
  Dent: '#2196F31A', // Blue with opacity
  Stain: '#9C27B01A', // Purple with opacity
  Crack: '#F443361A', // Red with opacity
  Chip: '#0096881A', // Teal with opacity
  Discoloration: '#7955481A', // Brown with opacity,
  Ok: '#4CAF50', // Green with opacity
  Defect: '#F44336', // Red with opacity
};

// For the text color, we'll use the full opacity version
export const defectTextColorMap: { [key: string]: string } = {
  Scratch: '#FF9800', // Orange
  Dent: '#2196F3', // Blue
  Stain: '#9C27B0', // Purple
  Crack: '#F44336', // Red
  Chip: '#009688', // Teal
  Discoloration: '#795548', // Brown
  Ok: '#FFFFFF', // White text on green background
  Defect: '#FFFFFF', // White text on red background
};

// Background colors for ok/defect status (full opacity)
export const statusColorMap: { [key: string]: string } = {
  Ok: '#4CAF50', // Green
  Defect: '#F44336', // Red
};
