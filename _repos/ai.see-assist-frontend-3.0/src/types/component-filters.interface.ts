export interface ComponentFilters {
  limit?: number;
  offset?: number;
  resultCode?: number;
  captureIds?: string[];
  componentIds?: string[];
  defectTypes?: string[];
  startDate?: string;
  endDate?: string;
  sort?:
    | 'updatedAt'
    | 'componentId'
    | 'aiDefectCount'
    | 'manualDefectCount'
    | 'status'
    | 'statusNOK'
    | 'statusFN'
    | 'statusFP'
    | 'statusOK';
  order?: 'asc' | 'desc';
  aiDefect?: 'all' | 'defect' | 'no-defect';
  annotation?: 'all' | 'annotated' | 'not-annotated';
  aiVsHuman?: 'all' | 'mismatch' | 'agreement';
}
