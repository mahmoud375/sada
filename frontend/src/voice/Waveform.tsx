import { useEffect, useRef } from 'react';

interface Props {
  buffer: AudioBuffer | null;
  /** Shared time axis in seconds, so dry and wet line up and the tail is visible. */
  duration: number;
  gain?: number;
  label: string;
  tone?: 'dry' | 'wet' | 'prev';
}

export default function Waveform({ buffer, duration, gain = 1, label, tone = 'wet' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (w <= 0 || h <= 0) return;
      c.width = w * dpr;
      c.height = h * dpr;
      const ctx = c.getContext('2d')!;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      const css = getComputedStyle(c);
      ctx.strokeStyle = css.getPropertyValue('--border').trim() || '#2e343d';
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      if (!buffer || duration <= 0) return;
      const data = buffer.getChannelData(0);
      const perPx = (duration * buffer.sampleRate) / w;
      ctx.fillStyle = css.color;
      for (let px = 0; px < w; px++) {
        const a = Math.floor(px * perPx);
        if (a >= data.length) break;
        const b = Math.min(data.length, Math.floor((px + 1) * perPx) + 1);
        let lo = 0;
        let hi = 0;
        for (let i = a; i < b; i++) {
          const v = data[i] * gain;
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        const y1 = h / 2 - Math.min(1, hi) * (h / 2);
        const y2 = h / 2 - Math.max(-1, lo) * (h / 2);
        ctx.fillRect(px, y1, 1, Math.max(1, y2 - y1));
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(c);
    return () => ro.disconnect();
  }, [buffer, duration, gain]);

  return <canvas ref={ref} className={`waveform waveform--${tone}`} role="img" aria-label={label} />;
}
