import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import type {
  ColumnMapping,
  CsvInputConfig,
  DatasetSummary,
  TelemetryFieldKey,
} from '../types/telemetry';
import {
  autoDetectColumnMapping,
  DEFAULT_CSV_INPUT_CONFIG,
  extractCsvHeaders,
} from '../utils/csvParser';
import { formatDurationMs } from '../utils/units';

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  summary: DatasetSummary | null;
  onImportText: (csvText: string, fileName: string, inputCfg: CsvInputConfig, mapping?: ColumnMapping) => void;
  onLoadSample: () => void;
  onDownloadSample: () => void;
}

const FIELD_LABELS: { key: TelemetryFieldKey; label: string; required: boolean }[] = [
  { key: 'timestamp', label: 'Timestamp', required: true },
  { key: 'objectId', label: 'Object ID (optional)', required: false },
  { key: 'lat', label: 'Latitude', required: true },
  { key: 'lon', label: 'Longitude', required: true },
  { key: 'height', label: 'Height / Altitude', required: true },
  { key: 'roll', label: 'Roll (φ)', required: true },
  { key: 'pitch', label: 'Pitch (θ)', required: true },
  { key: 'yaw', label: 'Yaw / Heading (ψ)', required: true },
];

export function CsvImportModal({
  open,
  onClose,
  summary,
  onImportText,
  onLoadSample,
  onDownloadSample,
}: CsvImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [pendingFileName, setPendingFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [inputCfg, setInputCfg] = useState<CsvInputConfig>({ ...DEFAULT_CSV_INPUT_CONFIG });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const stageFile = (file: File) => {
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const hdrs = extractCsvHeaders(text);
      if (hdrs.length === 0) {
        setErrorMsg('File appears empty or has no readable header row.');
        return;
      }
      setPendingText(text);
      setPendingFileName(file.name);
      setHeaders(hdrs);
      setMapping(autoDetectColumnMapping(hdrs));
    };
    reader.onerror = () => setErrorMsg('Could not read the selected file.');
    reader.readAsText(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) stageFile(file);
  };

  const handleApplyImport = () => {
    if (!pendingText || !mapping) return;
    setErrorMsg(null);
    try {
      onImportText(pendingText, pendingFileName, inputCfg, mapping);
      setPendingText(null);
      setHeaders([]);
      setMapping(null);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse CSV file.');
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Load 6DOF CSV file">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#0b111b] border border-slate-800 rounded-lg">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Load 6DOF CSV Telemetry</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Files are parsed locally in your browser with timestamp sorting and validation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV dialog"
            className="h-8 w-8 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`border border-dashed rounded-md p-6 text-center transition-colors ${
              dragging ? 'border-cyan-400 bg-cyan-500/10' : 'border-slate-700 bg-[#0f1622]'
            }`}
          >
            <Upload className="w-6 h-6 text-cyan-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-100">
              {pendingFileName ? `Selected: ${pendingFileName}` : 'Drop a timestamped .csv file here'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Expected columns: timestamp, object_id, lat, lon, height, roll, pitch, yaw
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-xs font-semibold bg-cyan-500 text-slate-950 rounded-md hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Choose CSV File
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadSample();
                  onClose();
                }}
                className="px-4 py-2 text-xs font-medium bg-slate-800 text-slate-100 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Load 360-Row Sample
              </button>
              <button
                type="button"
                onClick={onDownloadSample}
                className="px-3 py-2 text-xs font-medium border border-slate-700 text-slate-300 rounded-md hover:text-white hover:border-slate-600 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Sample CSV
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) stageFile(file);
                e.target.value = '';
              }}
            />
          </div>

          {errorMsg && (
            <div className="px-3 py-2.5 border border-rose-500/40 bg-rose-500/10 rounded text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Input Unit & Axis Convention */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-slate-800">
            <div>
              <label htmlFor="csv-height-unit" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Source Height Unit
              </label>
              <select
                id="csv-height-unit"
                value={inputCfg.heightUnit}
                onChange={(e) => setInputCfg((c) => ({ ...c, heightUnit: e.target.value as 'm' | 'ft' }))}
                className="w-full h-9 px-3 text-xs bg-[#0f1622] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                <option value="m">Meters (m) — Default</option>
                <option value="ft">Feet (ft)</option>
              </select>
            </div>

            <div>
              <label htmlFor="csv-angle-unit" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Source Roll / Pitch / Yaw Unit
              </label>
              <select
                id="csv-angle-unit"
                value={inputCfg.angleUnit}
                onChange={(e) => setInputCfg((c) => ({ ...c, angleUnit: e.target.value as 'deg' | 'rad' }))}
                className="w-full h-9 px-3 text-xs bg-[#0f1622] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                <option value="deg">Degrees (deg) — Default</option>
                <option value="rad">Radians (rad)</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={inputCfg.flipRoll}
                onChange={(e) => setInputCfg((c) => ({ ...c, flipRoll: e.target.checked }))}
                className="accent-cyan-500"
              />
              Invert roll sign (if +roll is left wing down)
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={inputCfg.flipPitch}
                onChange={(e) => setInputCfg((c) => ({ ...c, flipPitch: e.target.checked }))}
                className="accent-cyan-500"
              />
              Invert pitch sign (if +pitch is nose down)
            </label>
          </div>

          {/* Manual Column Mapper (shown when a file is staged) */}
          {mapping && headers.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200">Column Mapping</h3>
                <span className="text-[11px] text-slate-500">Auto-detected · adjust if needed</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FIELD_LABELS.map(({ key, label, required }) => (
                  <div key={key} className="flex items-center justify-between gap-2">
                    <label className="text-xs text-slate-400 whitespace-nowrap">
                      {label}
                      {required && <span className="text-cyan-400 ml-0.5">*</span>}
                    </label>
                    <select
                      value={mapping[key] === null ? '' : String(mapping[key])}
                      onChange={(e) =>
                        setMapping((prev) =>
                          prev
                            ? {
                                ...prev,
                                [key]: e.target.value === '' ? null : Number(e.target.value),
                              }
                            : prev
                        )
                      }
                      className="w-40 h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
                    >
                      <option value="">— Unmapped —</option>
                      {headers.map((h, i) => (
                        <option key={`${h}-${i}`} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleApplyImport}
                  className="px-4 py-2 text-xs font-semibold bg-cyan-500 text-slate-950 rounded-md hover:bg-cyan-400 transition-colors cursor-pointer"
                >
                  Import &amp; Replay File
                </button>
              </div>
            </div>
          )}

          {/* Current Loaded Dataset Summary */}
          {summary && (
            <div className="pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-2">
                <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
                Active Dataset: <span className="font-mono-tabular text-slate-100">{summary.fileName}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-tabular">
                <div>
                  <div className="text-[10px] text-slate-500">Valid Rows</div>
                  <div className="text-slate-100 font-semibold">{summary.validRows} / {summary.totalDataRows}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Skipped Rows</div>
                  <div className={summary.skippedRows > 0 ? 'text-amber-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                    {summary.skippedRows}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Objects / Rate</div>
                  <div className="text-slate-100 font-semibold">
                    {summary.objectCount} · {summary.avgSampleRateHz.toFixed(1)} Hz
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Duration</div>
                  <div className="text-slate-100 font-semibold">{formatDurationMs(summary.durationMs)}</div>
                </div>
              </div>

              {summary.issues.length > 0 && (
                <div className="mt-3 max-h-28 overflow-y-auto border border-amber-500/30 bg-amber-500/5 rounded p-2.5 text-[11px] font-mono-tabular text-amber-300 space-y-0.5">
                  {summary.issues.slice(0, 12).map((iss, idx) => (
                    <div key={`${iss.line}-${idx}`}>
                      Line {iss.line}: {iss.reason}
                    </div>
                  ))}
                  {summary.issues.length > 12 && (
                    <div className="text-amber-400/80">…and {summary.issues.length - 12} more</div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
