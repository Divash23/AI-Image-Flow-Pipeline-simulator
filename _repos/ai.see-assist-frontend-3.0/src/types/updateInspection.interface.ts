export interface Coordinates {
  x: number;
  y: number;
}

export interface HumanDefects {
  type: string;
  affected_image: string;
  location?: Coordinates;
  comment?: string;
}

export interface UpdateManualLabel {
  id?: number;
  componentId: string;
  captureId: string;
  defectPoint: {
    x: number;
    y: number;
    defectClass: string;
  };
  comments: string;
}
