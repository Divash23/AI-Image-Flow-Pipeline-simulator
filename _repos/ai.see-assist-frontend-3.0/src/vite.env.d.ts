interface ImportMetaEnv {
  readonly VITE_BACKEND_HOST: string;
  readonly VITE_BACKEND_PORT: string;
  readonly VITE_HISTORY_IMAGES: number;
  readonly VITE_CUSTOMER_LOGO: string;
  readonly VITE_SERVICE_CONTRACT: string;
  readonly VITE_THRESHOLD: string;
  readonly VITE_CAMERA_GRID_ROWS: string;
  readonly VITE_CAMERA_GRID_COLS: string;
  readonly VITE_CAMERA_TILE_WIDTH: string;
  readonly VITE_CAMERA_TILE_HEIGHT: string;
  readonly VITE_CAMERA_OVERLAP_PERCENTAGE: string;
  readonly VITE_PAGE_SIZE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
