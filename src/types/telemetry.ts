export type HeightUnit = 'm' | 'ft';
export type SpeedUnit = 'm/s' | 'km/h' | 'kt' | 'mph';
export type VerticalSpeedUnit = 'm/s' | 'ft/min';
export type DistanceUnit = 'm' | 'km' | 'NM' | 'mi';
export type CoordFormat = 'DD' | 'DMS';
export type AngleUnit = 'deg' | 'rad';
export type UnitPreset = 'metric' | 'aviation' | 'custom';

export interface UnitConfig {
  preset: UnitPreset;
  height: HeightUnit;
  speed: SpeedUnit;
  verticalSpeed: VerticalSpeedUnit;
  distance: DistanceUnit;
  coordFormat: CoordFormat;
  angle: AngleUnit;
}

export interface ThresholdConfig {
  maxAbsRollDeg: number;
  maxAbsPitchDeg: number;
  minHeightM: number;
  maxHeightM: number;
}

export interface CsvInputConfig {
  heightUnit: HeightUnit;
  angleUnit: AngleUnit;
  flipRoll: boolean;
  flipPitch: boolean;
}

export type TelemetryFieldKey =
  | 'timestamp'
  | 'objectId'
  | 'lat'
  | 'lon'
  | 'height'
  | 'roll'
  | 'pitch'
  | 'yaw';

export type ColumnMapping = Record<TelemetryFieldKey, number | null>;

/**
 * Canonical internal 6DOF telemetry sample (always stored in SI units).
 * Both Phase 1 CSV Replay and Phase 2 Server Streaming normalize into this shape.
 */
export interface TelemetrySample {
  timestampMs: number;
  objectId: string;
  lat: number;
  lon: number;
  heightM: number;
  rollDeg: number;
  pitchDeg: number;
  yawDeg: number; // [0, 360), 0 = North, clockwise
  groundSpeedMps: number;
  verticalSpeedMps: number;
  yawRateDegPerSec: number;
  cumDistanceM: number;
}

export interface ObjectTrack {
  objectId: string;
  color: string;
  samples: TelemetrySample[];
  startMs: number;
  endMs: number;
  minHeightM: number;
  maxHeightM: number;
  maxAbsRollDeg: number;
  maxAbsPitchDeg: number;
  totalDistanceM: number;
}

export interface ObjectInstantState {
  objectId: string;
  color: string;
  sample: TelemetrySample;
  lifecycle: 'active' | 'before_start' | 'ended';
  interpolated: boolean;
  sampleAgeMs: number;
  warnings: string[];
}

export interface ImportIssue {
  line: number;
  reason: string;
}

export interface DatasetSummary {
  fileName: string;
  totalDataRows: number;
  validRows: number;
  skippedRows: number;
  issues: ImportIssue[];
  objectCount: number;
  startMs: number;
  endMs: number;
  durationMs: number;
  avgSampleRateHz: number;
  globalMinHeightM: number;
  globalMaxHeightM: number;
  globalMaxAbsRollDeg: number;
  globalMaxAbsPitchDeg: number;
}

export interface TelemetryDataset {
  tracks: ObjectTrack[];
  trackMap: Record<string, ObjectTrack>;
  summary: DatasetSummary;
}

/**
 * Phase 2 server adapter contract.
 * Implement this interface for WebSocket, SSE, or REST polling without modifying
 * the map, instrumentation panel, profile chart, or unit conversion layer.
 */
export interface TelemetrySource {
  readonly mode: 'file' | 'server';
  start(): void;
  pause(): void;
  resume(): void;
  stop(): void;
}
