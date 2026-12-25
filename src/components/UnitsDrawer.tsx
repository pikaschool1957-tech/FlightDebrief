import { X } from 'lucide-react';
import type { ThresholdConfig, UnitConfig, UnitPreset } from '../types/telemetry';
import { DEFAULT_THRESHOLDS, UNIT_PRESETS } from '../utils/units';

interface UnitsDrawerProps {
  open: boolean;
  onClose: () => void;
  units: UnitConfig;
  onChangeUnits: (next: UnitConfig) => void;
  thresholds: ThresholdConfig;
  onChangeThresholds: (next: ThresholdConfig) => void;
}

export function UnitsDrawer({
  open,
  onClose,
  units,
  onChangeUnits,
  thresholds,
  onChangeThresholds,
}: UnitsDrawerProps) {
  if (!open) return null;

  const updateField = <K extends keyof UnitConfig>(key: K, value: UnitConfig[K]) => {
    onChangeUnits({ ...units, [key]: value, preset: 'custom' });
  };

  const applyPreset = (preset: Exclude<UnitPreset, 'custom'>) => {
    onChangeUnits({ ...UNIT_PRESETS[preset] });
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/55 flex justify-end" role="dialog" aria-modal="true" aria-label="Unit and threshold configuration">
      <div className="w-full max-w-sm h-full bg-[#0b111b] border-l border-slate-800 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Units &amp; Thresholds</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">Converts live without re-importing CSV.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close units panel"
            className="h-8 w-8 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Presets */}
          <div>
            <div className="text-[11px] font-medium text-slate-400 mb-2">Preset Profile</div>
            <div className="grid grid-cols-3 gap-1.5 bg-[#0f1622] border border-slate-800 p-1 rounded-md">
              <button
                type="button"
                onClick={() => applyPreset('metric')}
                className={`py-1.5 text-xs rounded transition-colors cursor-pointer ${
                  units.preset === 'metric' ? 'bg-slate-800 text-cyan-400 font-medium' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Metric SI
              </button>
              <button
                type="button"
                onClick={() => applyPreset('aviation')}
                className={`py-1.5 text-xs rounded transition-colors cursor-pointer ${
                  units.preset === 'aviation' ? 'bg-slate-800 text-cyan-400 font-medium' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Aviation
              </button>
              <button
                type="button"
                disabled
                className={`py-1.5 text-xs rounded ${
                  units.preset === 'custom' ? 'bg-slate-800 text-cyan-400 font-medium' : 'text-slate-600'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          {/* Display Unit Selectors */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <div className="text-[11px] font-medium text-slate-400">Display Units</div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="u-height" className="text-xs text-slate-300">Height / Altitude</label>
              <select
                id="u-height"
                value={units.height}
                onChange={(e) => updateField('height', e.target.value as UnitConfig['height'])}
                className="w-36 h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 cursor-pointer"
              >
                <option value="m">Meters (m)</option>
                <option value="ft">Feet (ft)</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="u-speed" className="text-xs text-slate-300">Ground Speed</label>
              <select
                id="u-speed"
                value={units.speed}
                onChange={(e) => updateField('speed', e.target.value as UnitConfig['speed'])}
                className="w-36 h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 cursor-pointer"
              >
                <option value="m/s">m/s</option>
                <option value="km/h">km/h</option>
                <option value="kt">Knots (kt)</option>
                <option value="mph">mph</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="u-vsi" className="text-xs text-slate-300">Vertical Speed</label>
              <select
                id="u-vsi"
                value={units.verticalSpeed}
                onChange={(e) => updateField('verticalSpeed', e.target.value as UnitConfig['verticalSpeed'])}
                className="w-36 h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 cursor-pointer"
              >
                <option value="m/s">m/s</option>
                <option value="ft/min">ft/min</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="u-dist" className="text-xs text-slate-300">Distance</label>
              <select
                id="u-dist"
                value={units.distance}
                onChange={(e) => updateField('distance', e.target.value as UnitConfig['distance'])}
                className="w-36 h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 cursor-pointer"
              >
                <option value="m">Meters (m)</option>
                <option value="km">Kilometers (km)</option>
                <option value="NM">Nautical Mi (NM)</option>
                <option value="mi">Miles (mi)</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="u-coord" className="text-xs text-slate-300">Coordinates</label>
              <select
                id="u-coord"
                value={units.coordFormat}
                onChange={(e) => updateField('coordFormat', e.target.value as UnitConfig['coordFormat'])}
                className="w-36 h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 cursor-pointer"
              >
                <option value="DD">Decimal (DD)</option>
                <option value="DMS">Deg Min Sec (DMS)</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="u-angle" className="text-xs text-slate-300">Attitude Angles</label>
              <select
                id="u-angle"
                value={units.angle}
                onChange={(e) => updateField('angle', e.target.value as UnitConfig['angle'])}
                className="w-36 h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 cursor-pointer"
              >
                <option value="deg">Degrees (°)</option>
                <option value="rad">Radians (rad)</option>
              </select>
            </div>
          </div>

          {/* Warning Thresholds */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-medium text-slate-400">Warning Thresholds</div>
              <button
                type="button"
                onClick={() => onChangeThresholds({ ...DEFAULT_THRESHOLDS })}
                className="text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="t-roll" className="block text-[10px] text-slate-500 mb-1">Max |Roll| (deg)</label>
                <input
                  id="t-roll"
                  type="number"
                  min={5}
                  max={90}
                  value={thresholds.maxAbsRollDeg}
                  onChange={(e) =>
                    onChangeThresholds({ ...thresholds, maxAbsRollDeg: Math.max(1, Number(e.target.value) || 30) })
                  }
                  className="w-full h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label htmlFor="t-pitch" className="block text-[10px] text-slate-500 mb-1">Max |Pitch| (deg)</label>
                <input
                  id="t-pitch"
                  type="number"
                  min={5}
                  max={90}
                  value={thresholds.maxAbsPitchDeg}
                  onChange={(e) =>
                    onChangeThresholds({ ...thresholds, maxAbsPitchDeg: Math.max(1, Number(e.target.value) || 20) })
                  }
                  className="w-full h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label htmlFor="t-hmin" className="block text-[10px] text-slate-500 mb-1">Min Height (m)</label>
                <input
                  id="t-hmin"
                  type="number"
                  value={thresholds.minHeightM}
                  onChange={(e) =>
                    onChangeThresholds({ ...thresholds, minHeightM: Number(e.target.value) || 0 })
                  }
                  className="w-full h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label htmlFor="t-hmax" className="block text-[10px] text-slate-500 mb-1">Max Height (m)</label>
                <input
                  id="t-hmax"
                  type="number"
                  value={thresholds.maxHeightM}
                  onChange={(e) =>
                    onChangeThresholds({ ...thresholds, maxHeightM: Math.max(10, Number(e.target.value) || 400) })
                  }
                  className="w-full h-8 px-2 text-xs font-mono-tabular bg-[#0f1622] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
