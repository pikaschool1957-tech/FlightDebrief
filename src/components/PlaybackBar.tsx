import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  Repeat,
  RotateCcw,
} from 'lucide-react';
import { formatDurationMs } from '../utils/units';

interface PlaybackBarProps {
  isPlaying: boolean;
  hasStarted: boolean;
  startMs: number;
  endMs: number;
  currentTimeMs: number;
  speed: number;
  loop: boolean;
  interpolate: boolean;
  fileName: string;
  validRows: number;
  skippedRows: number;
  onTogglePlay: () => void;
  onRestart: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onSeek: (timeMs: number) => void;
  onSpeedChange: (speed: number) => void;
  onToggleLoop: () => void;
  onToggleInterpolate: () => void;
  onDownloadSample: () => void;
  onOpenImportInfo: () => void;
}

const SPEEDS = [0.5, 1, 2, 5, 10];

export function PlaybackBar({
  isPlaying,
  hasStarted,
  startMs,
  endMs,
  currentTimeMs,
  speed,
  loop,
  interpolate,
  fileName,
  validRows,
  skippedRows,
  onTogglePlay,
  onRestart,
  onStepPrev,
  onStepNext,
  onSeek,
  onSpeedChange,
  onToggleLoop,
  onToggleInterpolate,
  onDownloadSample,
  onOpenImportInfo,
}: PlaybackBarProps) {
  const durationMs = Math.max(0, endMs - startMs);
  const elapsedMs = Math.max(0, Math.min(durationMs, currentTimeMs - startMs));
  const progressPct = durationMs > 0 ? (elapsedMs / durationMs) * 100 : 0;
  const atEnd = durationMs > 0 && currentTimeMs >= endMs;

  const primaryLabel = isPlaying ? 'Pause' : atEnd ? 'Replay' : hasStarted ? 'Continue' : 'Play';

  return (
    <footer className="bg-[#0b111b] border-t border-slate-800 px-4 py-2.5 shrink-0">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
        {/* Left: Transport Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onRestart}
            title="Restart (R)"
            aria-label="Restart playback"
            className="h-9 w-9 flex items-center justify-center rounded-md border border-slate-800 bg-[#0f1622] text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onStepPrev}
            title="Previous sample (Left Arrow)"
            aria-label="Step to previous sample"
            className="h-9 w-9 flex items-center justify-center rounded-md border border-slate-800 bg-[#0f1622] text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            title={`${primaryLabel} (Space)`}
            className={`h-9 px-4 flex items-center gap-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isPlaying
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {primaryLabel}
          </button>

          <button
            type="button"
            onClick={onStepNext}
            title="Next sample (Right Arrow)"
            aria-label="Step to next sample"
            className="h-9 w-9 flex items-center justify-center rounded-md border border-slate-800 bg-[#0f1622] text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Scrubber & Clock */}
        <div className="flex-1 flex items-center gap-3 min-w-0">
          <span className="text-xs font-mono-tabular text-slate-200 whitespace-nowrap shrink-0">
            {formatDurationMs(elapsedMs)}
          </span>
          <div className="relative flex-1 flex items-center">
            <input
              type="range"
              aria-label="Timeline playback scrubber"
              min={startMs}
              max={endMs || startMs + 1}
              step={50}
              value={Math.max(startMs, Math.min(endMs || startMs + 1, currentTimeMs))}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="telemetry-scrubber w-full"
            />
          </div>
          <span className="text-xs font-mono-tabular text-slate-400 whitespace-nowrap shrink-0">
            {formatDurationMs(durationMs)} · {progressPct.toFixed(0)}%
          </span>
        </div>

        {/* Right: Speed, Loop, Interpolation, File Info */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleLoop}
            title="Loop playback"
            className={`h-8 px-2.5 flex items-center gap-1 text-[11px] border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              loop
                ? 'bg-cyan-500/15 border-cyan-500/60 text-cyan-300'
                : 'bg-[#0f1622] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            Loop
          </button>

          <button
            type="button"
            onClick={onToggleInterpolate}
            title="Toggle smooth interpolation vs exact CSV samples"
            className={`h-8 px-2.5 text-[11px] border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              interpolate
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-[#0f1622] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {interpolate ? 'Smooth' : 'Step'}
          </button>

          <button
            type="button"
            onClick={onOpenImportInfo}
            className="hidden xl:inline-flex h-8 px-2.5 items-center text-[11px] font-mono-tabular text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Inspect loaded CSV details"
          >
            {fileName} · {validRows} rows{skippedRows > 0 ? ` (${skippedRows} skipped)` : ''}
          </button>

          <button
            type="button"
            onClick={onDownloadSample}
            title="Download the 360-row sample CSV file"
            className="h-8 px-2.5 flex items-center gap-1.5 text-[11px] bg-[#0f1622] border border-slate-800 rounded-md text-slate-300 hover:text-white hover:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Sample CSV
          </button>
        </div>
      </div>
    </footer>
  );
}
