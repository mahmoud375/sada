import type { HeatmapData } from '../types';

// Blue (weaker) → red (loud), built from the design tokens.
const STOPS: Array<[number, [number, number, number]]> = [
  [0.0, [0x1a, 0x6f, 0xa0]],
  [0.3, [0x2b, 0xbd, 0xf7]],
  [0.55, [0x22, 0xd3, 0xa5]],
  [0.8, [0xf5, 0xa6, 0x23]],
  [1.0, [0xef, 0x44, 0x44]],
];

export function heatColor(t: number): [number, number, number] {
  const u = Math.min(1, Math.max(0, t));
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    const [t0, c0] = STOPS[i - 1];
    if (u <= t1) {
      const k = (u - t0) / (t1 - t0);
      return [0, 1, 2].map(j => Math.round(c0[j] + k * (c1[j] - c0[j]))) as [number, number, number];
    }
  }
  return STOPS[STOPS.length - 1][1];
}

/** PNG data URL of the grid, north row on top so it lines up with the SVG plan. */
export function heatmapDataUrl(hm: HeatmapData): string {
  const c = document.createElement('canvas');
  c.width = hm.nx;
  c.height = hm.ny;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(hm.nx, hm.ny);
  const span = Math.max(hm.max - hm.min, 1e-6);
  for (let iy = 0; iy < hm.ny; iy++) {
    for (let ix = 0; ix < hm.nx; ix++) {
      const [r, g, b] = heatColor((hm.values[iy * hm.nx + ix] - hm.min) / span);
      const p = ((hm.ny - 1 - iy) * hm.nx + ix) * 4;
      img.data[p] = r;
      img.data[p + 1] = g;
      img.data[p + 2] = b;
      img.data[p + 3] = 200;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

export function HeatLegend({ hm }: { hm: HeatmapData }) {
  const grad = STOPS.map(([t, c]) => `rgb(${c.join(',')}) ${t * 100}%`).join(', ');
  return (
    <div className="heat-legend" aria-label={`SPL scale from ${hm.min.toFixed(1)} to ${hm.max.toFixed(1)} dB`}>
      <span>{hm.min.toFixed(0)} dB</span>
      <span className="heat-legend-bar" style={{ background: `linear-gradient(90deg, ${grad})` }} />
      <span>{hm.max.toFixed(0)} dB</span>
    </div>
  );
}
