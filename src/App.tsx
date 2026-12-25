import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import sampleCsvRaw from './data/sample_6dof_360.csv?raw';
import { GeoMap } from './components/GeoMap';
import { PilotInstruments } from './components/PilotInstruments';
import { ProfileChart } from './components/ProfileChart';
import { PlaybackBar } from './components/PlaybackBar';
import { CsvImportModal } from './components/CsvImportModal';
import { UnitsDrawer } from './components/UnitsDrawer';
import { ServerModePanel } from './components/ServerModePanel';
import type {
  ColumnMapping,
  CsvInputConfig,
  TelemetryDataset,
  ThresholdConfig,
  UnitConfig,
} from './types/telemetry';
import {
  DEFAULT_CSV_INPUT_CONFIG,
  getObjectStateAtTime,
  parseTelemetryCsv,
} from './utils/csvParser';
import {
  angleUnitSymbol,
  formatAngle,
  formatDistance,
  formatHeight,
  formatUtcTime,
  loadStoredThresholds,
  loadStoredUnits,
  saveStoredThresholds,
  saveStoredUnits,
} from './utils/units';

type ActiveMode = 'file' | 'server';

export default function App() {
  const [mode, setMode] = useState<ActiveMode>('file');
  const [units, setUnits] = useState<UnitConfig>(() => loadStoredUnits());
  const [thresholds, setThresholds] = useState<ThresholdConfig>(() => loadStoredThresholds());
  const [dataset, setDataset] = useState<TelemetryDataset | null>(() => {
    try {
      return parseTelemetryCsv(sampleCsvRaw, 'sample_6dof_360.csv', DEFAULT_CSV_INPUT_CONFIG);
    } catch {
      return null;
    }
  });
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(
    () => dataset?.tracks[0]?.objectId ?? null
  );

  // Playback state
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(() => dataset?.summary.startMs ?? 0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const [interpolate, setInterpolate] = useState(true);

  // UI overlays & drawers
  const [showProfile, setShowProfile] = useState(true);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [unitsOpen, setUnitsOpen] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  useEffect(() => {
    saveStoredUnits(units);
  }, [units]);

  useEffect(() => {
    saveStoredThresholds(thresholds);
  }, [thresholds]);

  // Animation loop for smooth 6DOF playback
  useEffect(() => {
    if (!isPlaying || !dataset || mode !== 'file') {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameRef.current = null;
      return;
    }

    const startMs = dataset.summary.startMs;
    const endMs = dataset.summary.endMs;

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const deltaRealMs = Math.min(200, now - lastFrameRef.current);
      lastFrameRef.current = now;

      setCurrentTimeMs((prev) => {
        const next = prev + deltaRealMs * speed;
        if (next >= endMs) {
          if (loop && endMs > startMs) {
            return startMs + ((next - endMs) % (endMs - startMs));
          }
          setIsPlaying(false);
          return endMs;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameRef.current = null;
    };
  }, [isPlaying, dataset, speed, loop, mode]);

  const applyNewDataset = useCallback(
    (next: TelemetryDataset) => {
      setIsPlaying(false);
      setHasStarted(false);
      setDataset(next);
      setSelectedObjectId(next.tracks[0]?.objectId ?? null);
      setCurrentTimeMs(next.summary.startMs);
      setFitTrigger((c) => c + 1);
      setMode('file');
      const warnSuffix =
        next.summary.skippedRows > 0 ? ` (${next.summary.skippedRows} skipped)` : '';
      showToast(
        `Loaded ${next.summary.fileName}: ${next.summary.validRows} rows, ${next.summary.objectCount} objects${warnSuffix}`
      );
    },
    [showToast]
  );

  const handleImportText = useCallback(
    (csvText: string, fileName: string, inputCfg: CsvInputConfig, mapping?: ColumnMapping) => {
      const parsed = parseTelemetryCsv(csvText, fileName, inputCfg, mapping);
      applyNewDataset(parsed);
    },
    [applyNewDataset]
  );

  const handleLoadSample = useCallback(() => {
    try {
      const parsed = parseTelemetryCsv(sampleCsvRaw, 'sample_6dof_360.csv', DEFAULT_CSV_INPUT_CONFIG);
      applyNewDataset(parsed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load sample CSV.');
    }
  }, [applyNewDataset, showToast]);

  const handleDownloadSample = useCallback(() => {
    const blob = new Blob([sampleCsvRaw], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample_6dof_360.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Downloaded sample_6dof_360.csv (360 data rows)');
  }, [showToast]);

  const handleTogglePlay = useCallback(() => {
    if (!dataset) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentTimeMs >= dataset.summary.endMs) {
      setCurrentTimeMs(dataset.summary.startMs);
    }
    setHasStarted(true);
    setIsPlaying(true);
  }, [dataset, isPlaying, currentTimeMs]);

  const handleRestart = useCallback(() => {
    if (!dataset) return;
    setIsPlaying(false);
    setHasStarted(false);
    setCurrentTimeMs(dataset.summary.startMs);
  }, [dataset]);

  const handleSeek = useCallback((timeMs: number) => {
    setCurrentTimeMs(timeMs);
    setHasStarted(true);
  }, []);

  const stepSample = useCallback(
    (direction: -1 | 1) => {
      if (!dataset) return;
      const track = (selectedObjectId && dataset.trackMap[selectedObjectId]) || dataset.tracks[0];
      if (!track) return;
      setIsPlaying(false);
      setHasStarted(true);

      const { samples } = track;
      if (direction === 1) {
        const next = samples.find((s) => s.timestampMs > currentTimeMs + 1);
        setCurrentTimeMs(next ? next.timestampMs : dataset.summary.endMs);
      } else {
        for (let i = samples.length - 1; i >= 0; i--) {
          if (samples[i].timestampMs < currentTimeMs - 1) {
            setCurrentTimeMs(samples[i].timestampMs);
            return;
          }
        }
        setCurrentTimeMs(dataset.summary.startMs);
      }
    },
    [dataset, selectedObjectId, currentTimeMs]
  );

  // Keyboard shortcuts: Space (Play/Pause/Continue), Arrows (Step), R (Restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (csvModalOpen || unitsOpen || mode !== 'file') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSample(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSample(1);
      } else if (e.key === 'r' || e.key === 'R') {
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [csvModalOpen, unitsOpen, mode, handleTogglePlay, stepSample, handleRestart]);

  // Compute instant 6DOF states for all objects at currentTimeMs
  const objectStates = useMemo(() => {
    if (!dataset) return [];
    return dataset.tracks.map((tr) =>
      getObjectStateAtTime(tr, currentTimeMs, interpolate, thresholds)
    );
  }, [dataset, currentTimeMs, interpolate, thresholds]);

  const selectedState = useMemo(() => {
    if (!objectStates.length) return null;
    return objectStates.find((s) => s.objectId === selectedObjectId) ?? objectStates[0];
  }, [objectStates, selectedObjectId]);

  const selectedTrack = useMemo(() => {
    if (!dataset || !selectedState) return null;
    return dataset.trackMap[selectedState.objectId] ?? null;
  }, [dataset, selectedState]);

  const activeCount = objectStates.filter((s) => s.lifecycle === 'active').length;
  const alertCount = objectStates.filter((s) => s.warnings.length > 0).length;
  const maxRollWarn = (dataset?.summary.globalMaxAbsRollDeg ?? 0) > thresholds.maxAbsRollDeg;
  const maxPitchWarn = (dataset?.summary.globalMaxAbsPitchDeg ?? 0) > thresholds.maxAbsPitchDeg;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#070b11] text-slate-100">
      {/* Top Bar Contract: 3 zones (Wordmark | Single-line Nav | 1 Primary CTA) */}
      <header className="h-12 px-5 bg-[#0b111b] border-b border-slate-800 flex items-center justify-between gap-8 shrink-0">
        <span className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          AttitudePlot
        </span>

        <nav className="flex items-center gap-6 text-xs font-medium overflow-x-auto">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              mode === 'file'
                ? 'text-cyan-400 border-b border-cyan-400'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            CSV Replay
          </button>
          <button
            type="button"
            onClick={() => setMode('server')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              mode === 'server'
                ? 'text-cyan-400 border-b border-cyan-400'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Server Feed
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('file');
              setShowProfile((v) => !v);
            }}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showProfile && mode === 'file'
                ? 'text-slate-100'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {showProfile ? 'Hide Profile' : 'Profile Chart'}
          </button>
          <button
            type="button"
            onClick={() => setUnitsOpen(true)}
            className="py-1 text-slate-400 hover:text-slate-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Units
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setCsvModalOpen(true)}
          className="h-8 px-3.5 flex items-center gap-1.5 text-xs font-semibold bg-cyan-500 text-slate-950 rounded-md hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          Load CSV
        </button>
      </header>

      {/* Main Content */}
      {mode === 'server' ? (
        <ServerModePanel onReturnToCsv={() => setMode('file')} />
      ) : (
        <>
          {/* Compact KPI Strip */}
          <div className="bg-[#090f18] border-b border-slate-800 px-5 py-2 flex items-center justify-between gap-6 overflow-x-auto shrink-0">
            <div className="flex items-center gap-6 shrink-0">
              <div>
                <div className="text-[10px] text-slate-500">Objects Active</div>
                <div className="text-xs font-mono-tabular font-semibold text-slate-100">
                  {activeCount} / {dataset?.summary.objectCount ?? 0}
                  {alertCount > 0 && (
                    <span className="text-amber-400 font-normal ml-2">▲ {alertCount} alert</span>
                  )}
                </div>
              </div>

              <div className="h-6 w-px bg-slate-800" />

              <div>
                <div className="text-[10px] text-slate-500">Playback Time</div>
                <div className="text-xs font-mono-tabular font-semibold text-slate-100">
                  {dataset ? formatUtcTime(currentTimeMs) : '--:--:--'}
                </div>
              </div>

              <div className="h-6 w-px bg-slate-800" />

              <div>
                <div className="text-[10px] text-slate-500">Height Range</div>
                <div className="text-xs font-mono-tabular font-semibold text-slate-100">
                  {dataset
                    ? `${formatHeight(dataset.summary.globalMinHeightM, units.height)} – ${formatHeight(dataset.summary.globalMaxHeightM, units.height)} ${units.height}`
                    : '—'}
                </div>
              </div>

              <div className="h-6 w-px bg-slate-800" />

              <div>
                <div className="text-[10px] text-slate-500">Peak |Roll| / |Pitch|</div>
                <div className="text-xs font-mono-tabular font-semibold">
                  <span className={maxRollWarn ? 'text-amber-400' : 'text-slate-100'}>
                    {dataset ? formatAngle(dataset.summary.globalMaxAbsRollDeg, units.angle) : '—'}
                  </span>
                  <span className="text-slate-600 mx-1">/</span>
                  <span className={maxPitchWarn ? 'text-amber-400' : 'text-slate-100'}>
                    {dataset ? formatAngle(dataset.summary.globalMaxAbsPitchDeg, units.angle) : '—'}
                  </span>
                  <span className="text-slate-500 font-normal ml-1">{angleUnitSymbol(units.angle)}</span>
                </div>
              </div>

              <div className="h-6 w-px bg-slate-800 hidden sm:block" />

              <div className="hidden sm:block">
                <div className="text-[10px] text-slate-500">Selected Track Dist</div>
                <div className="text-xs font-mono-tabular font-semibold text-slate-100">
                  {selectedTrack
                    ? `${formatDistance(selectedTrack.totalDistanceM, units.distance)} ${units.distance}`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="hidden lg:block text-[11px] font-mono-tabular text-slate-500 whitespace-nowrap shrink-0">
              {units.preset === 'aviation' ? 'Aviation' : units.preset === 'metric' ? 'Metric SI' : 'Custom'}
              {' · '}
              {dataset ? `${dataset.summary.avgSampleRateHz.toFixed(1)} Hz` : 'No data'}
            </div>
          </div>

          {/* Primary Split Stage: OpenStreetMap + Pilot Instrumentation Panel */}
          <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            <div className="flex-1 min-h-[280px] lg:min-h-0 min-w-0">
              <GeoMap
                tracks={dataset?.tracks ?? []}
                objectStates={objectStates}
                selectedObjectId={selectedState?.objectId ?? null}
                onSelectObject={setSelectedObjectId}
                currentTimeMs={currentTimeMs}
                units={units}
                fitTrigger={fitTrigger}
              />
            </div>

            <div className="w-full lg:w-[376px] xl:w-[404px] h-[42vh] lg:h-full shrink-0">
              <PilotInstruments
                state={selectedState}
                allStates={objectStates}
                onSelectObject={setSelectedObjectId}
                units={units}
                thresholds={thresholds}
                isPlaying={isPlaying}
              />
            </div>
          </main>

          {/* Optional Collapsible Profile Chart */}
          {showProfile && dataset && (
            <ProfileChart
              track={selectedTrack}
              startMs={dataset.summary.startMs}
              endMs={dataset.summary.endMs}
              currentTimeMs={currentTimeMs}
              onSeek={handleSeek}
              units={units}
              thresholds={thresholds}
            />
          )}

          {/* Playback Control Bar */}
          <PlaybackBar
            isPlaying={isPlaying}
            hasStarted={hasStarted}
            startMs={dataset?.summary.startMs ?? 0}
            endMs={dataset?.summary.endMs ?? 0}
            currentTimeMs={currentTimeMs}
            speed={speed}
            loop={loop}
            interpolate={interpolate}
            fileName={dataset?.summary.fileName ?? 'None'}
            validRows={dataset?.summary.validRows ?? 0}
            skippedRows={dataset?.summary.skippedRows ?? 0}
            onTogglePlay={handleTogglePlay}
            onRestart={handleRestart}
            onStepPrev={() => stepSample(-1)}
            onStepNext={() => stepSample(1)}
            onSeek={handleSeek}
            onSpeedChange={setSpeed}
            onToggleLoop={() => setLoop((v) => !v)}
            onToggleInterpolate={() => setInterpolate((v) => !v)}
            onDownloadSample={handleDownloadSample}
            onOpenImportInfo={() => setCsvModalOpen(true)}
          />
        </>
      )}

      {/* CSV Import Modal */}
      <CsvImportModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        summary={dataset?.summary ?? null}
        onImportText={handleImportText}
        onLoadSample={handleLoadSample}
        onDownloadSample={handleDownloadSample}
      />

      {/* Units & Thresholds Drawer */}
      <UnitsDrawer
        open={unitsOpen}
        onClose={() => setUnitsOpen(false)}
        units={units}
        onChangeUnits={setUnits}
        thresholds={thresholds}
        onChangeThresholds={setThresholds}
      />

      {/* Transient Notification Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[1100] px-4 py-2 bg-[#0f1622] border border-cyan-500/40 rounded-md text-xs text-slate-100 whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
