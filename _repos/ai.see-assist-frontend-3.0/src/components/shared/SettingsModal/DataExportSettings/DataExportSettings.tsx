import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, FileSpreadsheet, Package } from 'lucide-react';
import { SettingsMenuItem } from '../types';
import {
  exportInspectionResults,
  downloadBlob,
} from '../../../../services/exportService';
import './DataExportSettings.css';

interface DataExportSettingsProps {
  onSettingChange?: (id: string, value: string | number | boolean) => void;
  isPresetMode?: boolean;
}

export const DataExportSettings: React.FC<DataExportSettingsProps> = () => {
  const { t } = useTranslation();

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [componentIds, setComponentIds] = useState('');
  const [includeImages, setIncludeImages] = useState(false);
  const [fileFormat, setFileFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  const handleExport = async (withImages: boolean) => {
    setIsExporting(true);
    setExportStatus({ type: null, message: '' });

    try {
      // Parse component IDs from comma-separated input
      const ids = componentIds.trim()
        ? componentIds
            .split(',')
            .map(id => id.trim())
            .filter(id => id)
        : undefined;

      // Call export service
      const { blob, filename } = await exportInspectionResults({
        dateFrom,
        dateTo,
        componentIds: ids,
        includeImages: withImages,
        format: fileFormat,
      });

      // Download file with dynamic filename
      downloadBlob(blob, filename);

      setExportStatus({
        type: 'success',
        message: t(
          'settings.dataExport.exportSuccess',
          'Export downloaded successfully'
        ),
      });
    } catch (error) {
      console.error('Export failed:', error);

      // Handle 404 (no data) error
      let errorMessage = t(
        'settings.dataExport.exportError',
        'An error occurred'
      );
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as { response?: { status: number } };
        if (axiosError.response?.status === 404) {
          errorMessage = t(
            'settings.dataExport.noData',
            'No inspection results found for the selected filters'
          );
        }
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }

      setExportStatus({
        type: 'error',
        message: errorMessage,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleClearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setComponentIds('');
    setIncludeImages(false);
    setFileFormat('xlsx');
    setExportStatus({ type: null, message: '' });
  };

  return (
    <div className="data-export-settings">
      <div className="data-export-header">
        <FileSpreadsheet size={24} />
        <div className="data-export-header-text">
          <h3>{t('settings.dataExport.title', 'Excel Data Export')}</h3>
          <p className="data-export-description">
            {t(
              'settings.dataExport.description',
              'Export inspection results as Excel spreadsheet with optional images'
            )}
          </p>
        </div>
      </div>

      <div className="data-export-content">
        {/* Filters Section */}
        <div className="data-export-section">
          <h4 className="section-title">
            {t('settings.dataExport.filters', 'Filters')}
          </h4>

          <div className="filter-grid">
            {/* Date From */}
            <div className="filter-item">
              <label htmlFor="dateFrom">
                {t('settings.dataExport.dateFrom', 'From Date')}
              </label>
              <input
                id="dateFrom"
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className="date-input"
              />
            </div>

            {/* Date To */}
            <div className="filter-item">
              <label htmlFor="dateTo">
                {t('settings.dataExport.dateTo', 'To Date')}
              </label>
              <input
                id="dateTo"
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className="date-input"
              />
            </div>

            {/* Component IDs */}
            <div className="filter-item full-width">
              <label htmlFor="componentIds">
                {t('settings.dataExport.componentIds', 'Component IDs')}
                <span className="label-hint">
                  {t(
                    'settings.dataExport.componentIdsHint',
                    '(comma-separated, leave empty for all)'
                  )}
                </span>
              </label>
              <input
                id="componentIds"
                type="text"
                value={componentIds}
                onChange={e => setComponentIds(e.target.value)}
                placeholder="comp_001, comp_002, ..."
                className="text-input"
              />
            </div>

            {/* Include Images Toggle */}
            <div className="filter-item full-width">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={includeImages}
                  onChange={e => setIncludeImages(e.target.checked)}
                  className="checkbox-input"
                />
                <span>
                  {t(
                    'settings.dataExport.includeImages',
                    'Include images in ZIP file'
                  )}
                </span>
              </label>
              {includeImages && (
                <p className="filter-hint">
                  <Package size={14} />
                  {t(
                    'settings.dataExport.zipNote',
                    'Images will be organized by component in a ZIP archive'
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="filter-actions">
            <button
              onClick={handleClearFilters}
              className="btn-secondary"
              disabled={isExporting}
            >
              {t('settings.dataExport.clearFilters', 'Clear Filters')}
            </button>
          </div>
        </div>

        {/* File Format Section */}
        <div className="data-export-section">
          <h4 className="section-title">
            {t('settings.dataExport.fileFormat', 'File Format')}
          </h4>
          <div className="format-radio-group">
            <label className="format-radio-label">
              <input
                type="radio"
                name="fileFormat"
                value="xlsx"
                checked={fileFormat === 'xlsx'}
                onChange={() => setFileFormat('xlsx')}
                disabled={isExporting}
                className="format-radio-input"
              />
              <span>
                {t('settings.dataExport.formatExcel', 'Excel (.xlsx)')}
              </span>
            </label>
            <label className="format-radio-label">
              <input
                type="radio"
                name="fileFormat"
                value="csv"
                checked={fileFormat === 'csv'}
                onChange={() => setFileFormat('csv')}
                disabled={isExporting}
                className="format-radio-input"
              />
              <span>{t('settings.dataExport.formatCsv', 'CSV (.csv)')}</span>
            </label>
          </div>
        </div>

        {/* Export Actions Section */}
        <div className="data-export-section">
          <h4 className="section-title">
            {t('settings.dataExport.export', 'Export')}
          </h4>

          <div className="export-actions">
            <button
              onClick={() => handleExport(includeImages)}
              disabled={isExporting}
              className="btn-export-primary"
            >
              <Download size={20} />
              {isExporting
                ? t('settings.dataExport.exporting', 'Exporting...')
                : includeImages
                  ? t(
                      'settings.dataExport.downloadZip',
                      'Download ZIP with Images'
                    )
                  : fileFormat === 'csv'
                    ? t('settings.dataExport.downloadCsv', 'Download CSV File')
                    : t(
                        'settings.dataExport.downloadExcel',
                        'Download Excel File'
                      )}
            </button>
          </div>

          {/* Status Message */}
          {exportStatus.type && (
            <div
              className={`export-status ${exportStatus.type === 'success' ? 'status-success' : 'status-error'}`}
            >
              {exportStatus.message}
            </div>
          )}

          {/* Info Box */}
          <div className="info-box">
            <h5>{t('settings.dataExport.infoTitle', 'Export Contents')}</h5>
            <ul>
              <li>
                <strong>
                  {t('settings.dataExport.worksheet1', 'Worksheet 1:')}
                </strong>{' '}
                {t(
                  'settings.dataExport.worksheet1Desc',
                  'Subject Summary - One row per component with defect counts and percentages'
                )}
              </li>
              <li>
                <strong>
                  {t('settings.dataExport.worksheet2', 'Worksheet 2:')}
                </strong>{' '}
                {t(
                  'settings.dataExport.worksheet2Desc',
                  'Image Details - One row per image with defect breakdown'
                )}
              </li>
              <li>
                <strong>{t('settings.dataExport.format', 'Format:')}</strong>{' '}
                {fileFormat === 'csv'
                  ? t(
                      'settings.dataExport.formatCsvDesc',
                      'CSV (.csv) — compatible with Excel and Google Sheets'
                    )
                  : t(
                      'settings.dataExport.formatDesc',
                      'Microsoft Excel 2007+ (.xlsx) compatible with Excel and Google Sheets'
                    )}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

// Menu item configuration for Settings modal
export const dataExportMenuItem: SettingsMenuItem = {
  id: 'dataExport',
  title: 'Data Export',
  description: 'Export inspection results to Excel',
  icon: FileSpreadsheet,
  content: {
    sections: [],
  },
};
