import type { HeatmapData } from '../types';

type RGB = [number, number, number];

// Fallback stops matching --heat-0 .. --heat-4 in styles.css.
const DEFAULT_STOPS: Array<[number, string, RGB]> = [
  [0.0, '--heat-0', [0x28, 0x47, 0x6b]],
  [0.3, '--heat-1', [0x49, 0x7c, 0xb8]],
  [0.55, '--heat-2', [0x43, 0xa8, 0x8a]],
  [0.8, '--heat-3', [0xd9, 0x9f, 0x36]],
  [1.0, '--heat-4', [0xd9, 0x5b, 0x62]],
];

function parseHexRgb(raw: string, fallback: RGB): RGB {
  const s = raw.trim();
  const hex = s.startsWith('#') ? s.slice(1) : '';
  if (hex.length === 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return fallback;
}

function getStops(): Array<[number, RGB]> {
  if (typeof document === 'undefined') {
    return DEFAULT_STOPS.map(([t, , rgb]) => [t, rgb]);
  }
  const style = getComputedStyle(document.documentElement);
  return DEFAULT_STOPS.map(([t, token, fallback]) => [
    t,
    parseHexRgb(style.getPropertyValue(token), fallback),
  ]);
}

export function heatColor(t: number, stops: Array<[number, RGB]> = getStops()): RGB {
  const u = Math.min(1, Math.max(0, t));
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i];
    const [t0, c0] = stops[i - 1];
    if (u <= t1) {
      const k = (u - t0) / (t1 - t0);
      return [0, 1, 2].map(j => Math.round(c0[j] + k * (c1[j] - c0[j]))) as RGB;
    }
  }
  return stops[stops.length - 1][1];
}

/** PNG data URL of the grid, north row on top so it lines up with the SVG plan. */
export function heatmapDataUrl(hm: HeatmapData): string {
  const stops = getStops();
  const c = document.createElement('canvas');
  c.width = hm.nx;
  c.height = hm.ny;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(hm.nx, hm.ny);
  const span = Math.max(hm.max - hm.min, 1e-6);
  for (let iy = 0; iy < hm.ny; iy++) {
    for (let ix = 0; ix < hm.nx; ix++) {
      const [r, g, b] = heatColor((hm.values[iy * hm.nx + ix] - hm.min) / span, stops);
      const p = ((hm.ny - 1 - iy) * hm.nx + ix) * 4;
      img.data[p] = r;
      img.data[p + 1] = g;
      img.data[p + 2] = b;
      img.data[p + 3] = 205;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

export function HeatLegend({ hm }: { hm: HeatmapData }) {
  const grad = DEFAULT_STOPS.map(([t, token]) => `var(${token}) ${t * 100}%`).join(', ');
  return (
    <div className="heat-legend" aria-label={`SPL scale from ${hm.min.toFixed(1)} to ${hm.max.toFixed(1)} dB`}>
      <span>{hm.min.toFixed(0)} dB</span>
      <span className="heat-legend-bar" style={{ background: `linear-gradient(90deg, ${grad})` }} />
      <span>{hm.max.toFixed(0)} dB</span>
    </div>
  );
}
