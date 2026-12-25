import { useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import type { ObjectTrack, ThresholdConfig, UnitConfig } from '../types/telemetry';
import {
  angleUnitSymbol,
  convertAngle,
  convertHeight,
  formatDurationMs,
} from '../utils/units';

type ChannelKey = 'height' | 'roll' | 'pitch';

interface ProfileChartProps {
  track: ObjectTrack | null;
  startMs: number;
  endMs: number;
  currentTimeMs: number;
  onSeek: (timeMs: number) => void;
  units: UnitConfig;
  thresholds: ThresholdConfig;
}

const CHANNEL_META: Record<ChannelKey, { label: string; color: string }> = {
  height: { label: 'Height', color: '#06b6d4' },
  roll: { label: 'Roll', color: '#f59e0b' },
  pitch: { label: 'Pitch', color: '#10b981' },
};

export function ProfileChart({
  track,
  startMs,
  endMs,
  currentTimeMs,
  onSeek,
  units,
  thresholds,
}: ProfileChartProps) {
  const [channel, setChannel] = useState<ChannelKey>('height');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const width = 1000;
  const height = 136;
  const padL = 52;
  const padR = 16;
  const padT = 14;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const durationMs = Math.max(1, endMs - startMs);

  const series = useMemo(() => {
    if (!track) return null;
    const pts = track.samples.map((s) => {
      const value =
        channel === 'height'
          ? convertHeight(s.heightM, units.height)
          : channel === 'roll'
            ? convertAngle(s.rollDeg, units.angle)
            : convertAngle(s.pitchDeg, units.angle);
      return { t: s.timestampMs, v: value };
    });

    const values = pts.map((p) => p.v);
    let minV = Math.min(...values);
    let maxV = Math.max(...values);

    let warnHigh: number | null = null;
    let warnLow: number | null = null;
    if (channel === 'height') {
      warnLow = convertHeight(thresholds.minHeightM, units.height);
      warnHigh = convertHeight(thresholds.maxHeightM, units.height);
    } else if (channel === 'roll') {
      warnHigh = convertAngle(thresholds.maxAbsRollDeg, units.angle);
      warnLow = -warnHigh;
    } else {
      warnHigh = convertAngle(thresholds.maxAbsPitchDeg, units.angle);
      warnLow = -warnHigh;
    }

    // Ensure a modest breathing margin without squashing small signals
    if (channel !== 'height') {
      const peak = Math.max(Math.abs(minV), Math.abs(maxV), warnHigh ?? 0, 5);
      minV = -peak * 1.12;
      maxV = peak * 1.12;
    } else {
      const span = Math.max(10, maxV - minV);
      minV -= span * 0.1;
      maxV += span * 0.1;
    }

    const xOf = (t: number) => padL + ((t - startMs) / durationMs) * plotW;
    const yOf = (v: number) => padT + (1 - (v - minV) / Math.max(0.001, maxV - minV)) * plotH;

    const pathD = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.t).toFixed(1)},${yOf(p.v).toFixed(1)}`)
      .join(' ');

    const unitLabel = channel === 'height' ? units.height : angleUnitSymbol(units.angle);
    const decimals = channel === 'height' ? (units.height === 'ft' ? 0 : 1) : units.angle === 'rad' ? 3 : 1;

    return { pts, minV, maxV, warnHigh, warnLow, xOf, yOf, pathD, unitLabel, decimals };
  }, [track, channel, units, thresholds, startMs, durationMs, plotW, plotH]);

  const handlePointer = (e: MouseEvent<SVGSVGElement>, shouldSeek: boolean) => {
    if (!svgRef.current || !series) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(padL, Math.min(padL + plotW, relX));
    const ratio = (clampedX - padL) / plotW;
    const targetMs = startMs + ratio * durationMs;

    if (shouldSeek) {
      onSeek(targetMs);
    }

    // Find closest sample index for hover tooltip
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < series.pts.length; i++) {
      const d = Math.abs(series.pts[i].t - targetMs);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    setHoverIdx(best);
  };

  if (!track || !series) {
    return null;
  }

  const playX = Math.max(padL, Math.min(padL + plotW, series.xOf(currentTimeMs)));
  const hoverPt = hoverIdx !== null ? series.pts[hoverIdx] : null;
  const meta = CHANNEL_META[channel];
  const midV = (series.minV + series.maxV) / 2;

  return (
    <section
      aria-label="Time-series profile chart"
      className="bg-[#0b111b] border-t border-slate-800 px-4 py-2 select-none"
    >
      <div className="flex items-center justify-between gap-4 mb-1.5">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
            Profile · <span className="font-mono-tabular text-slate-100">{track.objectId}</span>
          </span>
          <div className="flex items-center bg-[#0f1622] border border-slate-800 rounded p-0.5">
            {(['height', 'roll', 'pitch'] as ChannelKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setChannel(key)}
                className={`px-2 py-0.5 text-[11px] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  channel === key
                    ? 'bg-slate-800 text-slate-100 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {CHANNEL_META[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="text-[11px] font-mono-tabular text-slate-400 whitespace-nowrap">
          {hoverPt ? (
            <>
              +{formatDurationMs(hoverPt.t - startMs)} ·{' '}
              <span style={{ color: meta.color }}>
                {hoverPt.v.toFixed(series.decimals)} {series.unitLabel}
              </span>
            </>
          ) : (
            'Click chart to scrub'
          )}
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[126px] cursor-crosshair block"
        onClick={(e) => handlePointer(e, true)}
        onMouseMove={(e) => handlePointer(e, false)}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Horizontal gridlines */}
        {[series.maxV, midV, series.minV].map((val, idx) => {
          const y = series.yOf(val);
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#1e293b" strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#64748b"
                fontFamily="IBM Plex Mono, monospace"
              >
                {val.toFixed(series.decimals)}
              </text>
            </g>
          );
        })}

        {/* Zero reference line for roll/pitch */}
        {channel !== 'height' && (
          <line
            x1={padL}
            y1={series.yOf(0)}
            x2={padL + plotW}
            y2={series.yOf(0)}
            stroke="#334155"
            strokeWidth="1"
          />
        )}

        {/* Warning threshold dashed lines */}
        {series.warnHigh !== null && series.warnHigh >= series.minV && series.warnHigh <= series.maxV && (
          <line
            x1={padL}
            y1={series.yOf(series.warnHigh)}
            x2={padL + plotW}
            y2={series.yOf(series.warnHigh)}
            stroke="#f59e0b"
            strokeWidth="1"
            strokeDasharray="4 4"
            strokeOpacity="0.6"
          />
        )}
        {series.warnLow !== null && series.warnLow >= series.minV && series.warnLow <= series.maxV && (
          <line
            x1={padL}
            y1={series.yOf(series.warnLow)}
            x2={padL + plotW}
            y2={series.yOf(series.warnLow)}
            stroke="#f59e0b"
            strokeWidth="1"
            strokeDasharray="4 4"
            strokeOpacity="0.6"
          />
        )}

        {/* Data polyline */}
        <path d={series.pathD} fill="none" stroke={meta.color} strokeWidth="2" strokeLinejoin="round" />

        {/* Playhead vertical line */}
        <line x1={playX} y1={padT} x2={playX} y2={padT + plotH} stroke="#f8fafc" strokeWidth="1.25" strokeOpacity="0.9" />

        {/* Hover probe */}
        {hoverPt && (
          <g>
            <line
              x1={series.xOf(hoverPt.t)}
              y1={padT}
              x2={series.xOf(hoverPt.t)}
              y2={padT + plotH}
              stroke={meta.color}
              strokeWidth="1"
              strokeDasharray="2 2"
              strokeOpacity="0.7"
            />
            <circle cx={series.xOf(hoverPt.t)} cy={series.yOf(hoverPt.v)} r="3.5" fill={meta.color} stroke="#070b11" strokeWidth="1.5" />
          </g>
        )}

        {/* X-axis time labels */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const x = padL + frac * plotW;
          const label = `+${formatDurationMs(frac * durationMs)}`;
          return (
            <text
              key={frac}
              x={x}
              y={height - 4}
              textAnchor={frac === 0 ? 'start' : frac === 1 ? 'end' : 'middle'}
              fontSize="10"
              fill="#64748b"
              fontFamily="IBM Plex Mono, monospace"
            >
              {label}
            </text>
          );
        })}
      </svg>
    </section>
  );
}
