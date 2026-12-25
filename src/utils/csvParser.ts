import type {
  ColumnMapping,
  CsvInputConfig,
  ImportIssue,
  ObjectInstantState,
  ObjectTrack,
  TelemetryDataset,
  TelemetryFieldKey,
  TelemetrySample,
  ThresholdConfig,
} from '../types/telemetry';
import { M_TO_FT, RAD_TO_DEG } from './units';

export const TRACK_COLORS = [
  '#06B6D4', // cyan
  '#F59E0B', // amber
  '#10B981', // emerald
  '#38BDF8', // sky
  '#F43F5E', // rose
  '#A78BFA', // violet
  '#FB923C', // orange
  '#2DD4BF', // teal
];

export const DEFAULT_CSV_INPUT_CONFIG: CsvInputConfig = {
  heightUnit: 'm',
  angleUnit: 'deg',
  flipRoll: false,
  flipPitch: false,
};

const FIELD_ALIASES: Record<TelemetryFieldKey, string[]> = {
  timestamp: ['timestamp', 'time', 'ts', 'datetime', 'utc', 'date_time', 'epoch', 't'],
  objectId: ['object_id', 'objectid', 'id', 'obj_id', 'callsign', 'track_id', 'vehicle', 'aircraft', 'name'],
  lat: ['lat', 'latitude', 'y'],
  lon: ['lon', 'lng', 'long', 'longitude', 'x'],
  height: ['height', 'hight', 'alt', 'altitude', 'z', 'elevation', 'elev', 'agl', 'msl'],
  roll: ['roll', 'phi', 'bank', 'roll_deg', 'roll_rad'],
  pitch: ['pitch', 'theta', 'pitch_deg', 'pitch_rad'],
  yaw: ['yaw', 'psi', 'heading', 'hdg', 'azimuth', 'course', 'yaw_deg', 'yaw_rad'],
};

export function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function extractCsvHeaders(csvText: string): string[] {
  const lines = csvText.replace(/^\uFEFF/, '').split(/\r?\n/);
  const firstNonEmpty = lines.find((l) => l.trim().length > 0);
  if (!firstNonEmpty) return [];
  return splitCsvLine(firstNonEmpty);
}

export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map((h) =>
    h
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
  );

  const mapping: ColumnMapping = {
    timestamp: null,
    objectId: null,
    lat: null,
    lon: null,
    height: null,
    roll: null,
    pitch: null,
    yaw: null,
  };

  const used = new Set<number>();
  const fields: TelemetryFieldKey[] = [
    'timestamp',
    'objectId',
    'lat',
    'lon',
    'height',
    'roll',
    'pitch',
    'yaw',
  ];

  // Exact match pass first
  for (const field of fields) {
    const aliases = FIELD_ALIASES[field];
    const idx = normalized.findIndex((h, i) => !used.has(i) && aliases.includes(h));
    if (idx !== -1) {
      mapping[field] = idx;
      used.add(idx);
    }
  }

  // Substring fallback pass
  for (const field of fields) {
    if (mapping[field] !== null) continue;
    const aliases = FIELD_ALIASES[field];
    const idx = normalized.findIndex(
      (h, i) => !used.has(i) && aliases.some((a) => a.length > 2 && h.includes(a))
    );
    if (idx !== -1) {
      mapping[field] = idx;
      used.add(idx);
    }
  }

  return mapping;
}

export function parseTimestampToMs(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;

  // Pure numeric epoch seconds or milliseconds
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return Number.NaN;
    // Heuristic: < 1e11 is epoch seconds, otherwise epoch ms
    return Math.abs(num) < 1e11 ? num * 1000 : num;
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? Number.NaN : parsed;
}

export function wrap360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  let d = toDeg - fromDeg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export function haversineDistanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function parseTelemetryCsv(
  csvText: string,
  fileName: string,
  inputConfig: CsvInputConfig = DEFAULT_CSV_INPUT_CONFIG,
  overrideMapping?: ColumnMapping
): TelemetryDataset {
  const rawLines = csvText.replace(/^\uFEFF/, '').split(/\r?\n/);
  const nonEmptyEntries: { lineNum: number; text: string }[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    if (rawLines[i].trim().length > 0) {
      nonEmptyEntries.push({ lineNum: i + 1, text: rawLines[i] });
    }
  }

  if (nonEmptyEntries.length < 2) {
    throw new Error('CSV file must include a header row and at least one data row.');
  }

  const headers = splitCsvLine(nonEmptyEntries[0].text);
  const mapping = overrideMapping ?? autoDetectColumnMapping(headers);

  const required: TelemetryFieldKey[] = ['timestamp', 'lat', 'lon', 'height', 'roll', 'pitch', 'yaw'];
  const missing = required.filter((k) => mapping[k] === null);
  if (missing.length > 0) {
    throw new Error(`Missing required CSV columns: ${missing.join(', ')}. Use the column mapper to assign them.`);
  }

  const issues: ImportIssue[] = [];
  const grouped = new Map<string, Omit<TelemetrySample, 'groundSpeedMps' | 'verticalSpeedMps' | 'yawRateDegPerSec' | 'cumDistanceM'>[]>();
  const dataEntries = nonEmptyEntries.slice(1);

  for (const entry of dataEntries) {
    const cols = splitCsvLine(entry.text);
    const tsRaw = cols[mapping.timestamp!] ?? '';
    const latRaw = cols[mapping.lat!] ?? '';
    const lonRaw = cols[mapping.lon!] ?? '';
    const heightRaw = cols[mapping.height!] ?? '';
    const rollRaw = cols[mapping.roll!] ?? '';
    const pitchRaw = cols[mapping.pitch!] ?? '';
    const yawRaw = cols[mapping.yaw!] ?? '';
    const objId = mapping.objectId !== null ? (cols[mapping.objectId] ?? '').trim() || 'OBJ-01' : 'OBJ-01';

    const timestampMs = parseTimestampToMs(tsRaw);
    const lat = Number(latRaw);
    const lon = Number(lonRaw);
    const heightIn = Number(heightRaw);
    const rollIn = Number(rollRaw);
    const pitchIn = Number(pitchRaw);
    const yawIn = Number(yawRaw);

    if (!Number.isFinite(timestampMs)) {
      issues.push({ line: entry.lineNum, reason: `Invalid timestamp "${tsRaw}"` });
      continue;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      issues.push({ line: entry.lineNum, reason: `Latitude out of range "${latRaw}"` });
      continue;
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      issues.push({ line: entry.lineNum, reason: `Longitude out of range "${lonRaw}"` });
      continue;
    }
    if (![heightIn, rollIn, pitchIn, yawIn].every(Number.isFinite)) {
      issues.push({ line: entry.lineNum, reason: 'Non-numeric height or 6DOF attitude value' });
      continue;
    }

    const heightM = inputConfig.heightUnit === 'ft' ? heightIn / M_TO_FT : heightIn;
    let rollDeg = inputConfig.angleUnit === 'rad' ? rollIn * RAD_TO_DEG : rollIn;
    let pitchDeg = inputConfig.angleUnit === 'rad' ? pitchIn * RAD_TO_DEG : pitchIn;
    const yawDegRaw = inputConfig.angleUnit === 'rad' ? yawIn * RAD_TO_DEG : yawIn;

    if (inputConfig.flipRoll) rollDeg = -rollDeg;
    if (inputConfig.flipPitch) pitchDeg = -pitchDeg;

    const list = grouped.get(objId) ?? [];
    list.push({
      timestampMs,
      objectId: objId,
      lat,
      lon,
      heightM,
      rollDeg,
      pitchDeg,
      yawDeg: wrap360(yawDegRaw),
    });
    grouped.set(objId, list);
  }

  if (grouped.size === 0) {
    throw new Error('No valid 6DOF telemetry rows found after validation.');
  }

  const tracks: ObjectTrack[] = [];
  const trackMap: Record<string, ObjectTrack> = {};
  let validRows = 0;
  let globalMinStart = Infinity;
  let globalMaxEnd = -Infinity;
  let globalMinHeightM = Infinity;
  let globalMaxHeightM = -Infinity;
  let globalMaxAbsRollDeg = 0;
  let globalMaxAbsPitchDeg = 0;
  let totalIntervalSum = 0;
  let totalIntervalCount = 0;

  let colorIdx = 0;
  for (const [objectId, rawSamples] of grouped.entries()) {
    rawSamples.sort((a, b) => a.timestampMs - b.timestampMs);

    const enriched: TelemetrySample[] = [];
    let cumDist = 0;
    let minH = Infinity;
    let maxH = -Infinity;
    let maxAbsR = 0;
    let maxAbsP = 0;

    for (let i = 0; i < rawSamples.length; i++) {
      const curr = rawSamples[i];
      let groundSpeedMps = 0;
      let verticalSpeedMps = 0;
      let yawRateDegPerSec = 0;

      if (i > 0) {
        const prev = rawSamples[i - 1];
        const dtSec = (curr.timestampMs - prev.timestampMs) / 1000;
        const dDist = haversineDistanceM(prev.lat, prev.lon, curr.lat, curr.lon);
        cumDist += dDist;
        if (dtSec > 0.001) {
          groundSpeedMps = dDist / dtSec;
          verticalSpeedMps = (curr.heightM - prev.heightM) / dtSec;
          yawRateDegPerSec = shortestAngleDelta(prev.yawDeg, curr.yawDeg) / dtSec;
          totalIntervalSum += dtSec;
          totalIntervalCount += 1;
        }
      }

      minH = Math.min(minH, curr.heightM);
      maxH = Math.max(maxH, curr.heightM);
      maxAbsR = Math.max(maxAbsR, Math.abs(curr.rollDeg));
      maxAbsP = Math.max(maxAbsP, Math.abs(curr.pitchDeg));

      enriched.push({
        ...curr,
        groundSpeedMps,
        verticalSpeedMps,
        yawRateDegPerSec,
        cumDistanceM: cumDist,
      });
    }

    // Back-fill index 0 kinematics from index 1 for smooth initial display
    if (enriched.length > 1) {
      enriched[0].groundSpeedMps = enriched[1].groundSpeedMps;
      enriched[0].verticalSpeedMps = enriched[1].verticalSpeedMps;
      enriched[0].yawRateDegPerSec = enriched[1].yawRateDegPerSec;
    }

    const startMs = enriched[0].timestampMs;
    const endMs = enriched[enriched.length - 1].timestampMs;
    const color = TRACK_COLORS[colorIdx % TRACK_COLORS.length];
    colorIdx++;

    const track: ObjectTrack = {
      objectId,
      color,
      samples: enriched,
      startMs,
      endMs,
      minHeightM: minH,
      maxHeightM: maxH,
      maxAbsRollDeg: maxAbsR,
      maxAbsPitchDeg: maxAbsP,
      totalDistanceM: cumDist,
    };

    tracks.push(track);
    trackMap[objectId] = track;
    validRows += enriched.length;
    globalMinStart = Math.min(globalMinStart, startMs);
    globalMaxEnd = Math.max(globalMaxEnd, endMs);
    globalMinHeightM = Math.min(globalMinHeightM, minH);
    globalMaxHeightM = Math.max(globalMaxHeightM, maxH);
    globalMaxAbsRollDeg = Math.max(globalMaxAbsRollDeg, maxAbsR);
    globalMaxAbsPitchDeg = Math.max(globalMaxAbsPitchDeg, maxAbsP);
  }

  const avgDtSec = totalIntervalCount > 0 ? totalIntervalSum / totalIntervalCount : 1;
  const avgSampleRateHz = avgDtSec > 0 ? 1 / avgDtSec : 0;

  return {
    tracks,
    trackMap,
    summary: {
      fileName,
      totalDataRows: dataEntries.length,
      validRows,
      skippedRows: issues.length,
      issues: issues.slice(0, 50),
      objectCount: tracks.length,
      startMs: globalMinStart,
      endMs: globalMaxEnd,
      durationMs: Math.max(0, globalMaxEnd - globalMinStart),
      avgSampleRateHz,
      globalMinHeightM,
      globalMaxHeightM,
      globalMaxAbsRollDeg,
      globalMaxAbsPitchDeg,
    },
  };
}

function evaluateWarnings(sample: TelemetrySample, thresholds: ThresholdConfig): string[] {
  const warnings: string[] = [];
  if (Math.abs(sample.rollDeg) > thresholds.maxAbsRollDeg) {
    warnings.push(`High Bank (${sample.rollDeg.toFixed(1)}°)`);
  }
  if (Math.abs(sample.pitchDeg) > thresholds.maxAbsPitchDeg) {
    warnings.push(`High Pitch (${sample.pitchDeg.toFixed(1)}°)`);
  }
  if (sample.heightM < thresholds.minHeightM) {
    warnings.push('Below Min Height');
  } else if (sample.heightM > thresholds.maxHeightM) {
    warnings.push('Above Max Height');
  }
  return warnings;
}

export function getObjectStateAtTime(
  track: ObjectTrack,
  timeMs: number,
  interpolate: boolean,
  thresholds: ThresholdConfig
): ObjectInstantState {
  const { samples } = track;
  if (timeMs <= track.startMs) {
    const sample = samples[0];
    return {
      objectId: track.objectId,
      color: track.color,
      sample,
      lifecycle: timeMs < track.startMs ? 'before_start' : 'active',
      interpolated: false,
      sampleAgeMs: Math.max(0, track.startMs - timeMs),
      warnings: evaluateWarnings(sample, thresholds),
    };
  }

  if (timeMs >= track.endMs) {
    const sample = samples[samples.length - 1];
    return {
      objectId: track.objectId,
      color: track.color,
      sample,
      lifecycle: timeMs > track.endMs ? 'ended' : 'active',
      interpolated: false,
      sampleAgeMs: Math.max(0, timeMs - track.endMs),
      warnings: evaluateWarnings(sample, thresholds),
    };
  }

  // Binary search for index where samples[lo].timestampMs <= timeMs <= samples[lo+1].timestampMs
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].timestampMs <= timeMs) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.timestampMs - a.timestampMs;

  if (!interpolate || span <= 0) {
    return {
      objectId: track.objectId,
      color: track.color,
      sample: a,
      lifecycle: 'active',
      interpolated: false,
      sampleAgeMs: Math.max(0, timeMs - a.timestampMs),
      warnings: evaluateWarnings(a, thresholds),
    };
  }

  const t = (timeMs - a.timestampMs) / span;
  const yawDeg = wrap360(a.yawDeg + shortestAngleDelta(a.yawDeg, b.yawDeg) * t);
  const sample: TelemetrySample = {
    timestampMs: timeMs,
    objectId: track.objectId,
    lat: a.lat + (b.lat - a.lat) * t,
    lon: a.lon + (b.lon - a.lon) * t,
    heightM: a.heightM + (b.heightM - a.heightM) * t,
    rollDeg: a.rollDeg + (b.rollDeg - a.rollDeg) * t,
    pitchDeg: a.pitchDeg + (b.pitchDeg - a.pitchDeg) * t,
    yawDeg,
    groundSpeedMps: a.groundSpeedMps + (b.groundSpeedMps - a.groundSpeedMps) * t,
    verticalSpeedMps: a.verticalSpeedMps + (b.verticalSpeedMps - a.verticalSpeedMps) * t,
    yawRateDegPerSec: a.yawRateDegPerSec + (b.yawRateDegPerSec - a.yawRateDegPerSec) * t,
    cumDistanceM: a.cumDistanceM + (b.cumDistanceM - a.cumDistanceM) * t,
  };

  return {
    objectId: track.objectId,
    color: track.color,
    sample,
    lifecycle: 'active',
    interpolated: true,
    sampleAgeMs: Math.min(timeMs - a.timestampMs, b.timestampMs - timeMs),
    warnings: evaluateWarnings(sample, thresholds),
  };
}
