/** TypeScript shapes mirroring data-model.md. */

export type OpeningKind = 'door' | 'window';
export type WallId = 'S' | 'N' | 'W' | 'E';
export type VerdictKey = 'ideal' | 'dry' | 'live' | 'muddy';
export type Tone = 'good' | 'caution' | 'bad';

export interface Surface {
  label: string;
  alpha: number;
}

export interface Opening {
  id: string;
  kind: OpeningKind;
  label: string;
  width: number;
  height: number;
  alpha: number;
  wall: WallId;
  offset: number;
  gap_height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Seating {
  label: string;
  seats: number;
  empty_alpha: number;
}

export interface RoomSpec {
  name: string;
  room_type: string;
  t60_band: [number, number];
  length: number;
  width: number;
  height: number;
  walls: Surface;
  ceiling: Surface;
  floor: Surface;
  openings: Opening[];
  seating: Seating;
  occupants: number;
  lw: number;
  q: number;
  source: Point;
}

export type WizardAnswers = Record<string, string>;

export interface Overrides {
  length?: number;
  width?: number;
  height?: number;
  occupants?: number;
  lw?: number;
}

export interface SurfaceElement {
  element: string;
  label: string;
  area: number;
  alpha: number;
  absorption: number;
  share: number;
  reflected: number;
  treatable: boolean;
}

export interface Verdict {
  key: VerdictKey;
  label: string;
  tone: Tone;
  band: [number, number];
}

export interface HeatmapData {
  nx: number;
  ny: number;
  dx: number;
  dy: number;
  values: number[]; // dB, row-major
  min: number;
  max: number;
}

export interface CornerSPL {
  x: number;
  y: number;
  spl: number;
}

export interface FieldPoint {
  r: number;
  direct: number;
  reverberant: number;
  total: number;
}

export interface GrowthDecay {
  intensity: Array<{ t: number; i: number }>;
  level: Array<{ t: number; db: number }>;
  steady: number;
  t_stop: number;
}

export interface SolutionStep {
  id: string;
  title: string;
  eq?: string | null;
  latex: string;
  note?: string | null;
}

export interface ListenerReadout {
  point: Point;
  distance: number;
  clamped: boolean;
  spl: number;
  direct_db: number;
  reverberant_db: number;
  direct_share: number;
  inside_rc: boolean;
}

export interface Analysis {
  volume: number;
  surface_total: number;
  absorption_total: number;
  alpha_mean: number;
  t60: number;
  tau: number;
  decay_rate: number;
  room_constant: number;
  critical_distance: number;
  verdict: Verdict;
  breakdown: SurfaceElement[];
  treat_first: string;
  heatmap: HeatmapData;
  corners: CornerSPL[];
  field_curve: FieldPoint[];
  growth_decay: GrowthDecay;
  listener?: ListenerReadout | null;
  solution: SolutionStep[];
}

export interface Row {
  quantity: string;
  unit: string;
  printed?: number | null;
  golden: number;
  computed: number;
  precision: number;
  pass: boolean;
  note?: string | null;
}

export interface VerificationPreset {
  id: string;
  title: string;
  source: string;
  rows: Row[];
  room?: RoomSpec | null;
  note?: string | null;
  solution: SolutionStep[];
  params?: { lw: number; q: number; R: number } | null;
}

export interface FieldResponse {
  point: FieldPoint;
  critical_distance: number;
  curve: FieldPoint[];
  solution: SolutionStep[];
}

export interface Material {
  id: string;
  label: string;
  alpha: number;
}

// Catalog

export interface CatalogOption {
  id: string;
  label: string;
  value: Record<string, unknown>;
}

export interface CatalogQuestion {
  id: string;
  label: string;
  help?: string;
  options: CatalogOption[];
  default?: string;
}

export interface Catalog {
  questions: CatalogQuestion[];
  occupant_absorption: number;
  door: { width: number; height: number };
  gap_alpha: number;
  verdicts: Record<string, { label: string; tone: Tone }>;
  materials: { door: Material[]; window: Material[] };
}

// Frontend voice state (not in API responses)

export interface RenderResult {
  wav: Blob;
  peak: number;
  changeLabel: string;
  readout: ListenerReadout;
}

export interface VoiceState {
  dry: Blob | null;
  current?: RenderResult;
  previous?: RenderResult;
  pending: boolean;
  master_gain: number;
}

export interface ApiError {
  detail: string;
  field: string | null;
}
