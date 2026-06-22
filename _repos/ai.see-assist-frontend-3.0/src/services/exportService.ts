import { getApiClient } from '../api/apiClient';

export interface ExportXlsxParams {
  dateFrom?: string;
  dateTo?: string;
  componentIds?: string[];
  includeImages?: boolean;
  format?: 'xlsx' | 'csv';
}

/**
 * Export inspection results as XLSX or ZIP
 * @param params - Export filters and options
 * @returns Object containing blob and filename
 */
export const exportInspectionResults = async (
  params: ExportXlsxParams
): Promise<{ blob: Blob; filename: string }> => {
  const api = await getApiClient();

  // Build query parameters
  const queryParams = new URLSearchParams();

  if (params.dateFrom) {
    queryParams.append('dateFrom', new Date(params.dateFrom).toISOString());
  }
  if (params.dateTo) {
    const dateTo = new Date(params.dateTo);
    dateTo.setHours(23, 59, 59, 999);
    queryParams.append('dateTo', dateTo.toISOString());
  }
  if (params.componentIds && params.componentIds.length > 0) {
    params.componentIds.forEach(id => queryParams.append('componentIds', id));
  }
  if (params.includeImages) {
    queryParams.append('includeImages', 'true');
  }
  if (params.format) {
    queryParams.append('format', params.format);
  }

  const queryString = queryParams.toString();
  const url = `/exports/xlsx${queryString ? `?${queryString}` : ''}`;

  // Request with responseType blob — longer timeout for large exports
  const response = await api.get(url, {
    responseType: 'blob',
    timeout: 120000,
  });

  // Extract filename from Content-Disposition header
  // Axios normalizes headers to lowercase
  const isCsv = params.format === 'csv';
  let filename = params.includeImages
    ? 'inspection-results.zip'
    : isCsv
      ? 'inspection-results.csv'
      : 'inspection-results.xlsx';

  const contentDisposition =
    response.headers['content-disposition'] ||
    response.headers['Content-Disposition'];

  if (contentDisposition) {
    // Match filename="value" or filename=value
    const filenameMatch = contentDisposition.match(
      /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i
    );
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1].replace(/['"]/g, '').trim();
    }
  }

  return { blob: response.data, filename };
};

/**
 * Trigger browser download for a blob
 * @param blob - File blob
 * @param filename - Download filename
 */
export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};
