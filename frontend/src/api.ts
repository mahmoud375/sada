/** Fetch wrappers for all Sada API endpoints. All errors become Error objects with
 *  `.field: string | null` and `.status: number` attached. */

import type {
  Catalog,
  RoomSpec,
  WizardAnswers,
  Overrides,
  Analysis,
  Point,
  ListenerReadout,
  VerificationPreset,
  FieldResponse,
  ApiError,
} from './types';

const BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const body: ApiError = await res.json().catch(() => ({
      detail: `HTTP ${res.status}`,
      field: null,
    }));
    const err = Object.assign(new Error(body.detail), {
      field: body.field,
      status: res.status,
    });
    throw err;
  }
  return res.json() as Promise<T>;
}

export function getCatalog(signal?: AbortSignal): Promise<Catalog> {
  return request('/catalog', { signal });
}

export function roomFromAnswers(
  answers: WizardAnswers,
  overrides: Overrides = {},
  signal?: AbortSignal,
): Promise<RoomSpec> {
  return request('/rooms/from-answers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers, overrides }),
    signal,
  });
}

export function analyze(
  room: RoomSpec,
  listener?: Point | null,
  signal?: AbortSignal,
): Promise<Analysis> {
  return request('/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room, listener: listener ?? undefined }),
    signal,
  });
}

export interface RenderResponse {
  wav: Blob;
  peak: number;
  rir_seconds: number;
  trimmed: boolean;
  pcm_scale: number;
  readout: ListenerReadout;
}

export async function render(
  clip: Blob,
  room: RoomSpec,
  listener: Point,
  signal?: AbortSignal,
): Promise<RenderResponse> {
  const form = new FormData();
  form.append('clip', clip, 'clip.wav');
  form.append('request', JSON.stringify({ room, listener }));
  const res = await fetch(`${BASE}/render`, { method: 'POST', body: form, signal });
  if (!res.ok) {
    const body: ApiError = await res.json().catch(() => ({
      detail: `HTTP ${res.status}`,
      field: null,
    }));
    throw Object.assign(new Error(body.detail), { field: body.field, status: res.status });
  }
  const wav = await res.blob();
  const readout = JSON.parse(res.headers.get('X-Sada-Readout') ?? '{}') as ListenerReadout;
  return {
    wav,
    peak: parseFloat(res.headers.get('X-Sada-Peak') ?? '0'),
    rir_seconds: parseFloat(res.headers.get('X-Sada-Rir-Seconds') ?? '0'),
    trimmed: res.headers.get('X-Sada-Trimmed') === 'true',
    pcm_scale: parseFloat(res.headers.get('X-Sada-PCM-Scale') ?? '1'),
    readout,
  };
}

export async function getTestSignal(signal?: AbortSignal): Promise<Blob> {
  const res = await fetch(`${BASE}/test-signal`, { signal });
  if (!res.ok) {
    const body: ApiError = await res.json().catch(() => ({
      detail: `HTTP ${res.status}`,
      field: null,
    }));
    throw Object.assign(new Error(body.detail), { field: body.field, status: res.status });
  }
  return res.blob();
}

export function getVerification(signal?: AbortSignal): Promise<VerificationPreset[]> {
  return request('/verification', { signal });
}

export function field(
  params: { lw: number; q: number; R: number; r: number; r_max?: number },
  signal?: AbortSignal,
): Promise<FieldResponse> {
  return request('/field', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal,
  });
}
