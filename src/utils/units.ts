import type {
  AngleUnit,
  CoordFormat,
  DistanceUnit,
  HeightUnit,
  SpeedUnit,
  ThresholdConfig,
  UnitConfig,
  UnitPreset,
  VerticalSpeedUnit,
} from '../types/telemetry';

const UNITS_STORAGE_KEY = 'attitudeplot_units_v1';
const THRESHOLDS_STORAGE_KEY = 'attitudeplot_thresholds_v1';

export const UNIT_PRESETS: Record<Exclude<UnitPreset, 'custom'>, UnitConfig> = {
  metric: {
    preset: 'metric',
    height: 'm',
    speed: 'm/s',
    verticalSpeed: 'm/s',
    distance: 'km',
    coordFormat: 'DD',
    angle: 'deg',
  },
  aviation: {
    preset: 'aviation',
    height: 'ft',
    speed: 'kt',
    verticalSpeed: 'ft/min',
    distance: 'NM',
    coordFormat: 'DMS',
    angle: 'deg',
  },
};

export const DEFAULT_UNITS: UnitConfig = { ...UNIT_PRESETS.metric };

export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  maxAbsRollDeg: 30,
  maxAbsPitchDeg: 20,
  minHeightM: 20,
  maxHeightM: 400,
};

export const M_TO_FT = 3.280839895;
export const MPS_TO_KT = 1.943844492;
export const MPS_TO_KMH = 3.6;
export const MPS_TO_MPH = 2.236936292;
export const MPS_TO_FPM = 196.8503937;
export const M_TO_NM = 0.000539956803;
export const M_TO_MI = 0.000621371192;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function convertHeight(heightM: number, unit: HeightUnit): number {
  return unit === 'ft' ? heightM * M_TO_FT : heightM;
}

export function convertSpeed(speedMps: number, unit: SpeedUnit): number {
  switch (unit) {
    case 'km/h':
      return speedMps * MPS_TO_KMH;
    case 'kt':
      return speedMps * MPS_TO_KT;
    case 'mph':
      return speedMps * MPS_TO_MPH;
    default:
      return speedMps;
  }
}

export function convertVerticalSpeed(vsiMps: number, unit: VerticalSpeedUnit): number {
  return unit === 'ft/min' ? vsiMps * MPS_TO_FPM : vsiMps;
}

export function convertDistance(distanceM: number, unit: DistanceUnit): number {
  switch (unit) {
    case 'km':
      return distanceM / 1000;
    case 'NM':
      return distanceM * M_TO_NM;
    case 'mi':
      return distanceM * M_TO_MI;
    default:
      return distanceM;
  }
}

export function convertAngle(angleDeg: number, unit: AngleUnit): number {
  return unit === 'rad' ? angleDeg * DEG_TO_RAD : angleDeg;
}

export function formatHeight(heightM: number, unit: HeightUnit, decimals?: number): string {
  const val = convertHeight(heightM, unit);
  const d = decimals ?? (unit === 'ft' ? 0 : 1);
  return val.toFixed(d);
}

export function formatSpeed(speedMps: number, unit: SpeedUnit): string {
  const val = convertSpeed(speedMps, unit);
  return val.toFixed(1);
}

export function formatVerticalSpeed(vsiMps: number, unit: VerticalSpeedUnit): string {
  const val = convertVerticalSpeed(vsiMps, unit);
  const sign = val >= 0.05 ? '+' : '';
  return `${sign}${val.toFixed(unit === 'ft/min' ? 0 : 1)}`;
}

export function formatDistance(distanceM: number, unit: DistanceUnit): string {
  const val = convertDistance(distanceM, unit);
  if (unit === 'm') return val.toFixed(0);
  return val.toFixed(2);
}

export function formatAngle(angleDeg: number, unit: AngleUnit, signed = false): string {
  const val = convertAngle(angleDeg, unit);
  const decimals = unit === 'rad' ? 3 : 1;
  const sign = signed && val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)}`;
}

export function formatYaw(yawDeg: number, unit: AngleUnit): string {
  const norm = ((yawDeg % 360) + 360) % 360;
  if (unit === 'rad') {
    return (norm * DEG_TO_RAD).toFixed(3);
  }
  return norm.toFixed(1).padStart(5, '0');
}

export function formatCoord(value: number, isLat: boolean, format: CoordFormat): string {
  if (format === 'DD') {
    return value.toFixed(6);
  }
  const dir = isLat ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFull = (abs - deg) * 60;
  const min = Math.floor(minFull);
  const sec = (minFull - min) * 60;
  return `${deg}°${String(min).padStart(2, '0')}'${sec.toFixed(1).padStart(4, '0')}"${dir}`;
}

export function angleUnitSymbol(unit: AngleUnit): string {
  return unit === 'rad' ? 'rad' : '°';
}

export function formatDurationMs(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((clamped % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatUtcTime(epochMs: number): string {
  const d = new Date(epochMs);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  const ms = String(d.getUTCMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms} UTC`;
}

export function loadStoredUnits(): UnitConfig {
  try {
    const raw = localStorage.getItem(UNITS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UNITS };
    const parsed = JSON.parse(raw) as Partial<UnitConfig>;
    return {
      ...DEFAULT_UNITS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_UNITS };
  }
}

export function saveStoredUnits(config: UnitConfig): void {
  try {
    localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function loadStoredThresholds(): ThresholdConfig {
  try {
    const raw = localStorage.getItem(THRESHOLDS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_THRESHOLDS };
    const parsed = JSON.parse(raw) as Partial<ThresholdConfig>;
    return {
      maxAbsRollDeg: Number.isFinite(parsed.maxAbsRollDeg) ? Number(parsed.maxAbsRollDeg) : DEFAULT_THRESHOLDS.maxAbsRollDeg,
      maxAbsPitchDeg: Number.isFinite(parsed.maxAbsPitchDeg) ? Number(parsed.maxAbsPitchDeg) : DEFAULT_THRESHOLDS.maxAbsPitchDeg,
      minHeightM: Number.isFinite(parsed.minHeightM) ? Number(parsed.minHeightM) : DEFAULT_THRESHOLDS.minHeightM,
      maxHeightM: Number.isFinite(parsed.maxHeightM) ? Number(parsed.maxHeightM) : DEFAULT_THRESHOLDS.maxHeightM,
    };
  } catch {
    return { ...DEFAULT_THRESHOLDS };
  }
}

export function saveStoredThresholds(config: ThresholdConfig): void {
  try {
    localStorage.setItem(THRESHOLDS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}
