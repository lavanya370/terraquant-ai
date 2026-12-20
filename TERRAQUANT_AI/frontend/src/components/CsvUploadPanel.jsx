import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  downloadTextFile,
  parseCsvText,
  validateEnvironmentalCsv,
} from '../utils/csv.js';
import { Badge, Button, Card } from './ui/index.jsx';

export default function CsvUploadPanel({
  title,
  medium,
  requiredColumns,
  numericColumns,
  templateCsv,
  templateFilename,
  activeSource,
  onImport,
  onReset,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [validation, setValidation] = useState(null);
  const [previewRows, setPreviewRows] = useState([]);
  const [importSuccess, setImportSuccess] = useState('');

  const handleFile = async (file) => {
    setImportSuccess('');
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setFileName(file.name);
      setPreviewRows([]);
      setValidation({
        valid: false,
        errors: ['Please select a .csv file.'],
        warnings: [],
        normalizedRows: [],
      });
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      const result = validateEnvironmentalCsv(
        parsed,
        requiredColumns,
        numericColumns,
      );
      setFileName(file.name);
      setValidation(result);
      setPreviewRows(result.normalizedRows.slice(0, 6));
    } catch {
      setFileName(file.name);
      setPreviewRows([]);
      setValidation({
        valid: false,
        errors: ['Unable to read the selected file. Please check file encoding (UTF-8 CSV).'],
        warnings: [],
        normalizedRows: [],
      });
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleConfirmImport = () => {
    if (!validation?.valid || validation.normalizedRows.length === 0) return;
    onImport(validation.normalizedRows, fileName);
    setImportSuccess(
      `Imported ${validation.normalizedRows.length} validated ${medium} record(s) from "${fileName}".`,
    );
    setValidation(null);
    setPreviewRows([]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleCancelPreview = () => {
    setValidation(null);
    setPreviewRows([]);
    setFileName('');
    setImportSuccess('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDownloadTemplate = () => {
    downloadTextFile(templateCsv, templateFilename);
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#159F91]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#E5EEF0]">{title}</h2>
            <Badge tone={activeSource.startsWith('Uploaded') ? 'emerald' : 'amber'}>
              Active: {activeSource}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-[#A8B8BE]">
            Required columns:{' '}
            <code className="rounded bg-[#223740] px-1.5 py-0.5 text-[#62BBD0]">
              {requiredColumns.join(', ')}
            </code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleDownloadTemplate}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            CSV Template
          </Button>
          {activeSource.startsWith('Uploaded') && (
            <Button variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore Demonstration Data
            </Button>
          )}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-7 text-center transition ${
          dragging
            ? 'border-[#62BBD0] bg-[#159F91]/12'
            : 'border-[#A8B8BE]/25 bg-[#15232C] hover:border-[#159F91]/60'
        }`}
      >
        <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-[#223740] text-[#62BBD0] ring-1 ring-[#62BBD0]/25">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-[#E5EEF0]">
          Drop your {medium} CSV dataset here, or browse from your device
        </p>
        <p className="mt-1 text-xs text-[#A8B8BE]">
          Files are parsed and validated locally in your browser before updating the workspace.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          id={`csv-upload-${medium}`}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <label
          htmlFor={`csv-upload-${medium}`}
          className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#62BBD0]/35 bg-[#223740] px-4 py-2 text-xs font-medium text-[#E5EEF0] transition hover:border-[#62BBD0] hover:bg-[#27404a]"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Choose CSV File
        </label>
      </div>

      {importSuccess && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[#2D9C7D]/40 bg-[#2D9C7D]/14 px-4 py-3 text-xs text-[#A8E0CF]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D9C7D]" aria-hidden="true" />
          <span>{importSuccess}</span>
        </div>
      )}

      {validation && !validation.valid && (
        <div
          role="alert"
          className="space-y-1.5 rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 px-4 py-3 text-xs text-[#E6A3A3]"
        >
          <div className="flex items-center gap-2 font-semibold text-[#F0B8B8]">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#C45D5D]" aria-hidden="true" />
            CSV Validation Failed ({fileName})
          </div>
          <ul className="list-disc space-y-0.5 pl-6">
            {validation.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {validation?.valid && (
        <div className="space-y-3 rounded-xl border border-[#159F91]/35 bg-[#15232C] p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5EEF0]">
              <CheckCircle2 className="h-4 w-4 text-[#159F91]" aria-hidden="true" />
              <span className="font-semibold">
                Validated preview: {validation.normalizedRows.length} rows ready
              </span>
              <span className="text-[#A8B8BE]">({fileName})</span>
              {validation.totalSkipped > 0 && (
                <Badge tone="amber">{validation.totalSkipped} skipped</Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={handleCancelPreview}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleConfirmImport}>
                Load Into Analysis
              </Button>
            </div>
          </div>

          {validation.warnings.length > 0 && (
            <ul className="list-disc space-y-0.5 rounded-lg border border-[#C9923B]/25 bg-[#C9923B]/10 px-6 py-2 text-[11px] text-[#E8CA94]">
              {validation.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}

          <div className="overflow-x-auto rounded-lg border border-[#A8B8BE]/15 bg-[#1B2B34]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#223740] text-[10px] uppercase tracking-wider text-[#A8B8BE]">
                <tr>
                  {requiredColumns.map((col) => (
                    <th key={col} className="whitespace-nowrap px-3 py-2">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A8B8BE]/10">
                {previewRows.map((row) => (
                  <tr key={row.id}>
                    {requiredColumns.map((col) => (
                      <td
                        key={col}
                        className="whitespace-nowrap px-3 py-2 text-[#E5EEF0] tabular-nums"
                      >
                        {row[col]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {validation.normalizedRows.length > previewRows.length && (
            <p className="text-[11px] text-[#A8B8BE]">
              Showing first {previewRows.length} of {validation.normalizedRows.length} validated rows.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
