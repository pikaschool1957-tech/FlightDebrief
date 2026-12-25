import type { ObjectInstantState, ThresholdConfig, UnitConfig } from '../types/telemetry';
import {
  angleUnitSymbol,
  formatAngle,
  formatCoord,
  formatDistance,
  formatHeight,
  formatSpeed,
  formatUtcTime,
  formatVerticalSpeed,
  formatYaw,
} from '../utils/units';

interface PilotInstrumentsProps {
  state: ObjectInstantState | null;
  allStates: ObjectInstantState[];
  onSelectObject: (id: string) => void;
  units: UnitConfig;
  thresholds: ThresholdConfig;
  isPlaying: boolean;
}

function AttitudeIndicator({
  rollDeg,
  pitchDeg,
  units,
  rollWarn,
  pitchWarn,
}: {
  rollDeg: number;
  pitchDeg: number;
  units: UnitConfig;
  rollWarn: boolean;
  pitchWarn: boolean;
}) {
  // Clamp pitch visual translation so horizon remains readable
  const pitchClamped = Math.max(-45, Math.min(45, pitchDeg));
  const pxPerDeg = 1.65;
  const pitchOffsetY = pitchClamped * pxPerDeg;
  const bankTicks = [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60];
  const pitchLines = [-30, -20, -10, -5, 5, 10, 20, 30];

  return (
    <div className="flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-medium text-slate-400">Attitude</span>
        <span className="text-[10px] font-mono-tabular text-slate-500">
          {rollWarn || pitchWarn ? (
            <span className="text-amber-400">▲ Limit</span>
          ) : (
            'Horizon'
          )}
        </span>
      </div>

      <svg
        viewBox="0 0 180 180"
        className="w-full max-w-[172px] aspect-square select-none"
        role="img"
        aria-label={`Attitude indicator: roll ${rollDeg.toFixed(1)} degrees, pitch ${pitchDeg.toFixed(1)} degrees`}
      >
        <defs>
          <clipPath id="adi-clip">
            <circle cx="90" cy="90" r="76" />
          </clipPath>
        </defs>

        {/* Outer bezel */}
        <circle cx="90" cy="90" r="82" fill="#0b111b" stroke="#1e293b" strokeWidth="1.5" />

        {/* Rotating & translating sky/ground + pitch ladder */}
        <g clipPath="url(#adi-clip)">
          <g transform={`rotate(${(-rollDeg).toFixed(2)}, 90, 90) translate(0, ${pitchOffsetY.toFixed(2)})`}>
            {/* Sky */}
            <rect x="-120" y="-220" width="420" height="310" fill="#123859" />
            {/* Ground */}
            <rect x="-120" y="90" width="420" height="310" fill="#4a3119" />
            {/* Horizon line */}
            <line x1="-120" y1="90" x2="300" y2="90" stroke="#f8fafc" strokeWidth="1.8" />

            {/* Pitch ladder */}
            {pitchLines.map((p) => {
              const y = 90 - p * pxPerDeg;
              const isMajor = Math.abs(p) % 10 === 0;
              const half = isMajor ? 22 : 11;
              return (
                <g key={p}>
                  <line
                    x1={90 - half}
                    y1={y}
                    x2={90 + half}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeWidth={isMajor ? 1.2 : 0.9}
                    strokeOpacity={isMajor ? 0.9 : 0.6}
                  />
                  {isMajor && (
                    <>
                      <text
                        x={90 - half - 4}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="7.5"
                        fill="#e2e8f0"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {Math.abs(p)}
                      </text>
                      <text
                        x={90 + half + 4}
                        y={y + 3}
                        textAnchor="start"
                        fontSize="7.5"
                        fill="#e2e8f0"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {Math.abs(p)}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* Bank angle arc ticks (top) */}
          <g>
            {bankTicks.map((deg) => {
              const isMajor = deg === 0 || Math.abs(deg) === 30 || Math.abs(deg) === 60;
              const r1 = isMajor ? 66 : 70;
              const r2 = 75;
              const rad = ((deg - 90) * Math.PI) / 180;
              const x1 = 90 + r1 * Math.cos(rad);
              const y1 = 90 + r1 * Math.sin(rad);
              const x2 = 90 + r2 * Math.cos(rad);
              const y2 = 90 + r2 * Math.sin(rad);
              return (
                <line
                  key={deg}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={deg === 0 ? '#06b6d4' : '#e2e8f0'}
                  strokeWidth={isMajor ? 1.5 : 0.9}
                  strokeOpacity="0.85"
                />
              );
            })}
            {/* Rotating bank pointer */}
            <g transform={`rotate(${(-rollDeg).toFixed(2)}, 90, 90)`}>
              <polygon points="90,22 86,29 94,29" fill={rollWarn ? '#f59e0b' : '#06b6d4'} />
            </g>
          </g>
        </g>

        {/* Fixed aircraft symbol */}
        <g stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M52 90 L74 90 L78 96" />
          <path d="M128 90 L106 90 L102 96" />
          <circle cx="90" cy="90" r="2.2" fill="#f59e0b" stroke="none" />
        </g>

        {/* Subtle inner glass ring */}
        <circle cx="90" cy="90" r="76" fill="none" stroke="#334155" strokeWidth="1" />
      </svg>

      <div className="w-full mt-2 grid grid-cols-2 gap-2 text-center font-mono-tabular">
        <div>
          <div className="text-[10px] text-slate-500">Roll</div>
          <div className={`text-xs font-semibold ${rollWarn ? 'text-amber-400' : 'text-slate-100'}`}>
            {formatAngle(rollDeg, units.angle, true)}
            <span className="text-slate-500 font-normal ml-0.5">{angleUnitSymbol(units.angle)}</span>
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Pitch</div>
          <div className={`text-xs font-semibold ${pitchWarn ? 'text-amber-400' : 'text-slate-100'}`}>
            {formatAngle(pitchDeg, units.angle, true)}
            <span className="text-slate-500 font-normal ml-0.5">{angleUnitSymbol(units.angle)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function HeadingIndicator({
  yawDeg,
  yawRateDegPerSec,
  units,
}: {
  yawDeg: number;
  yawRateDegPerSec: number;
  units: UnitConfig;
}) {
  const ticks = [];
  for (let d = 0; d < 360; d += 10) {
    const isCard = d % 90 === 0;
    const isMajor = d % 30 === 0;
    const rad = ((d - 90) * Math.PI) / 180;
    const rOuter = 72;
    const rInner = isCard ? 60 : isMajor ? 63 : 67;
    const x1 = 90 + rInner * Math.cos(rad);
    const y1 = 90 + rInner * Math.sin(rad);
    const x2 = 90 + rOuter * Math.cos(rad);
    const y2 = 90 + rOuter * Math.sin(rad);
    const labelR = 49;
    const lx = 90 + labelR * Math.cos(rad);
    const ly = 90 + labelR * Math.sin(rad);
    const label = d === 0 ? 'N' : d === 90 ? 'E' : d === 180 ? 'S' : d === 270 ? 'W' : String(d / 10);

    ticks.push(
      <g key={d}>
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={d === 0 ? '#f43f5e' : isMajor ? '#e2e8f0' : '#475569'}
          strokeWidth={isCard ? 1.8 : isMajor ? 1.2 : 0.8}
        />
        {isMajor && (
          <text
            x={lx}
            y={ly + 3.2}
            textAnchor="middle"
            fontSize={isCard ? '10.5' : '8.5'}
            fontWeight={isCard ? '600' : '400'}
            fill={d === 0 ? '#f43f5e' : isCard ? '#f8fafc' : '#94a3b8'}
            fontFamily="IBM Plex Mono, monospace"
            transform={`rotate(${yawDeg.toFixed(1)}, ${lx.toFixed(2)}, ${ly.toFixed(2)})`}
          >
            {label}
          </text>
        )}
      </g>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-medium text-slate-400">Heading (Yaw)</span>
        <span className="text-[10px] font-mono-tabular text-slate-500">True</span>
      </div>

      <svg
        viewBox="0 0 180 180"
        className="w-full max-w-[172px] aspect-square select-none"
        role="img"
        aria-label={`Compass heading ${yawDeg.toFixed(1)} degrees`}
      >
        <circle cx="90" cy="90" r="82" fill="#0b111b" stroke="#1e293b" strokeWidth="1.5" />
        <circle cx="90" cy="90" r="74" fill="#090f18" stroke="#1e293b" strokeWidth="1" />

        {/* Rotating compass rose */}
        <g transform={`rotate(${(-yawDeg).toFixed(2)}, 90, 90)`}>{ticks}</g>

        {/* Fixed aircraft glyph at center */}
        <path
          d="M90 73 L93 84 L106 93 L106 96 L93 92 L92 103 L98 107 L98 109 L90 107 L82 109 L82 107 L88 103 L87 92 L74 96 L74 93 L87 84 Z"
          fill="#06b6d4"
          fillOpacity="0.88"
        />

        {/* Fixed lubber triangle */}
        <polygon points="90,15 86,8 94,8" fill="#f59e0b" />
        <line x1="90" y1="15" x2="90" y2="28" stroke="#f59e0b" strokeWidth="1.6" />
      </svg>

      <div className="w-full mt-2 grid grid-cols-2 gap-2 text-center font-mono-tabular">
        <div>
          <div className="text-[10px] text-slate-500">Yaw</div>
          <div className="text-xs font-semibold text-cyan-400">
            {formatYaw(yawDeg, units.angle)}
            <span className="text-slate-500 font-normal ml-0.5">{angleUnitSymbol(units.angle)}</span>
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Yaw Rate</div>
          <div className="text-xs font-semibold text-slate-100">
            {formatAngle(yawRateDegPerSec, units.angle, true)}
            <span className="text-slate-500 font-normal ml-0.5">{angleUnitSymbol(units.angle)}/s</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PilotInstruments({
  state,
  allStates,
  onSelectObject,
  units,
  thresholds,
  isPlaying,
}: PilotInstrumentsProps) {
  if (!state) {
    return (
      <aside className="h-full bg-[#0b111b] border-l border-slate-800 p-6 flex flex-col items-center justify-center text-center">
        <p className="text-sm font-medium text-slate-200">No object selected</p>
        <p className="mt-1.5 text-xs text-slate-500 max-w-[240px]">
          Load a timestamped 6DOF CSV file or select an object on the map to drive the pilot instrumentation panel.
        </p>
      </aside>
    );
  }

  const { sample, warnings, lifecycle, interpolated, sampleAgeMs } = state;
  const rollWarn = Math.abs(sample.rollDeg) > thresholds.maxAbsRollDeg;
  const pitchWarn = Math.abs(sample.pitchDeg) > thresholds.maxAbsPitchDeg;
  const heightWarn = sample.heightM < thresholds.minHeightM || sample.heightM > thresholds.maxHeightM;

  // Normalized bar positions
  const heightPct = Math.max(
    0,
    Math.min(100, ((sample.heightM - thresholds.minHeightM) / Math.max(1, thresholds.maxHeightM - thresholds.minHeightM)) * 100)
  );
  const vsiMaxMps = 12;
  const vsiClamped = Math.max(-vsiMaxMps, Math.min(vsiMaxMps, sample.verticalSpeedMps));
  const vsiBarPct = (Math.abs(vsiClamped) / vsiMaxMps) * 50;

  let statusText = '● Nominal';
  let statusClass = 'text-emerald-400';
  if (warnings.length > 0) {
    statusText = `▲ ${warnings[0]}`;
    statusClass = 'text-amber-400';
  } else if (lifecycle === 'ended') {
    statusText = '■ Track Ended';
    statusClass = 'text-slate-400';
  } else if (lifecycle === 'before_start') {
    statusText = '○ Before Start';
    statusClass = 'text-slate-400';
  } else if (!isPlaying) {
    statusText = '❚❚ Paused';
    statusClass = 'text-cyan-400';
  }

  return (
    <aside className="h-full bg-[#0b111b] border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col overflow-y-auto">
      {/* Header / Object Selector */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="selected-object-select" className="block text-[10px] text-slate-500 mb-1">
            Pilot Instrumentation
          </label>
          <select
            id="selected-object-select"
            value={state.objectId}
            onChange={(e) => onSelectObject(e.target.value)}
            className="w-full h-8 px-2.5 text-xs font-mono-tabular font-semibold bg-[#0f1622] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            {allStates.map((s) => (
              <option key={s.objectId} value={s.objectId}>
                {s.objectId}
              </option>
            ))}
          </select>
        </div>
        <div className="text-right shrink-0 pt-4">
          <div className={`text-[11px] font-medium whitespace-nowrap ${statusClass}`}>{statusText}</div>
          <div className="text-[10px] font-mono-tabular text-slate-500">
            {interpolated ? 'Smooth' : 'Exact'} · {(sampleAgeMs / 1000).toFixed(2)}s
          </div>
        </div>
      </div>

      {/* Primary Glass-Cockpit Gauges: Attitude + Heading */}
      <div className="px-4 py-4 border-b border-slate-800 grid grid-cols-2 gap-4">
        <AttitudeIndicator
          rollDeg={sample.rollDeg}
          pitchDeg={sample.pitchDeg}
          units={units}
          rollWarn={rollWarn}
          pitchWarn={pitchWarn}
        />
        <HeadingIndicator
          yawDeg={sample.yawDeg}
          yawRateDegPerSec={sample.yawRateDegPerSec}
          units={units}
        />
      </div>

      {/* Height, Ground Speed & Vertical Speed */}
      <div className="px-4 py-3.5 border-b border-slate-800 grid grid-cols-3 divide-x divide-slate-800">
        <div className="pr-3">
          <div className="text-[10px] text-slate-400">Height</div>
          <div className={`mt-1 text-lg font-semibold font-mono-tabular leading-tight ${heightWarn ? 'text-amber-400' : 'text-slate-100'}`}>
            {formatHeight(sample.heightM, units.height)}
            <span className="text-[10px] font-normal text-slate-400 ml-1">{units.height}</span>
          </div>
          <div className="mt-2 h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full transition-transform duration-100"
              style={{
                width: `${heightPct}%`,
                backgroundColor: heightWarn ? '#f59e0b' : '#06b6d4',
              }}
            />
          </div>
        </div>

        <div className="px-3">
          <div className="text-[10px] text-slate-400">Ground Spd</div>
          <div className="mt-1 text-lg font-semibold font-mono-tabular leading-tight text-slate-100">
            {formatSpeed(sample.groundSpeedMps, units.speed)}
            <span className="text-[10px] font-normal text-slate-400 ml-1">{units.speed}</span>
          </div>
          <div className="mt-2 text-[10px] font-mono-tabular text-slate-500">
            Dist {formatDistance(sample.cumDistanceM, units.distance)} {units.distance}
          </div>
        </div>

        <div className="pl-3">
          <div className="text-[10px] text-slate-400">Vert. Spd</div>
          <div
            className={`mt-1 text-lg font-semibold font-mono-tabular leading-tight ${
              sample.verticalSpeedMps > 0.2
                ? 'text-emerald-400'
                : sample.verticalSpeedMps < -0.2
                  ? 'text-amber-400'
                  : 'text-slate-100'
            }`}
          >
            {formatVerticalSpeed(sample.verticalSpeedMps, units.verticalSpeed)}
            <span className="text-[10px] font-normal text-slate-400 ml-1">{units.verticalSpeed}</span>
          </div>
          <div className="mt-2 relative h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-500" />
            <div
              className="absolute top-0 bottom-0"
              style={{
                left: vsiClamped >= 0 ? '50%' : `${50 - vsiBarPct}%`,
                width: `${vsiBarPct}%`,
                backgroundColor: vsiClamped >= 0 ? '#10b981' : '#f59e0b',
              }}
            />
          </div>
        </div>
      </div>

      {/* Exact 6DOF & Geographic Position Readout */}
      <div className="px-4 py-3.5 flex-1">
        <div className="text-[11px] font-medium text-slate-400 mb-2.5">6DOF State Vector</div>
        <dl className="divide-y divide-slate-800/70 text-xs">
          <div className="py-1.5 flex items-center justify-between gap-2">
            <dt className="text-slate-500">Latitude</dt>
            <dd className="font-mono-tabular text-slate-100">{formatCoord(sample.lat, true, units.coordFormat)}</dd>
          </div>
          <div className="py-1.5 flex items-center justify-between gap-2">
            <dt className="text-slate-500">Longitude</dt>
            <dd className="font-mono-tabular text-slate-100">{formatCoord(sample.lon, false, units.coordFormat)}</dd>
          </div>
          <div className="py-1.5 flex items-center justify-between gap-2">
            <dt className="text-slate-500">Height</dt>
            <dd className={`font-mono-tabular ${heightWarn ? 'text-amber-400' : 'text-slate-100'}`}>
              {formatHeight(sample.heightM, units.height, units.height === 'ft' ? 1 : 2)} {units.height}
            </dd>
          </div>
          <div className="py-1.5 flex items-center justify-between gap-2">
            <dt className="text-slate-500">Roll (φ)</dt>
            <dd className={`font-mono-tabular ${rollWarn ? 'text-amber-400' : 'text-slate-100'}`}>
              {formatAngle(sample.rollDeg, units.angle, true)} {angleUnitSymbol(units.angle)}
            </dd>
          </div>
          <div className="py-1.5 flex items-center justify-between gap-2">
            <dt className="text-slate-500">Pitch (θ)</dt>
            <dd className={`font-mono-tabular ${pitchWarn ? 'text-amber-400' : 'text-slate-100'}`}>
              {formatAngle(sample.pitchDeg, units.angle, true)} {angleUnitSymbol(units.angle)}
            </dd>
          </div>
          <div className="py-1.5 flex items-center justify-between gap-2">
            <dt className="text-slate-500">Yaw (ψ)</dt>
            <dd className="font-mono-tabular text-cyan-400">
              {formatYaw(sample.yawDeg, units.angle)} {angleUnitSymbol(units.angle)}
            </dd>
          </div>
          <div className="py-1.5 flex items-center justify-between gap-2">
            <dt className="text-slate-500">Timestamp</dt>
            <dd className="font-mono-tabular text-slate-300 text-[11px]">{formatUtcTime(sample.timestampMs)}</dd>
          </div>
        </dl>

        {warnings.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-1">
            {warnings.map((w) => (
              <div key={w} className="text-[11px] text-amber-400 font-mono-tabular">
                ▲ {w}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
