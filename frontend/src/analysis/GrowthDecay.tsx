import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Analysis } from '../types';
import { AXIS, COLORS, GRID, TOOLTIP } from './chartTheme';

export default function GrowthDecay({ analysis }: { analysis: Analysis }) {
  const gd = analysis.growth_decay;
  const intensity = gd.intensity.map(p => ({ t: +p.t.toFixed(4), i: p.i / gd.steady }));
  const decay = gd.level.filter(p => p.t > gd.t_stop).map(p => ({ t: +(p.t - gd.t_stop).toFixed(4), db: p.db }));
  decay.unshift({ t: 0, db: 0 });
  return (
    <div className="chart-pair">
      <figure className="chart">
        <figcaption>Intensity I/I∞ — growth I = (W/A)(1 − e^(−t/τ)), then decay after the source stops</figcaption>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={intensity} margin={{ top: 8, right: 16, bottom: 18, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="t" type="number" domain={[0, 'dataMax']} {...AXIS} tickFormatter={v => v.toFixed(2)} label={{ value: 't (s)', position: 'insideBottom', offset: -8, fill: COLORS.muted, fontSize: 11 }} />
            <YAxis {...AXIS} domain={[0, 1.05]} tickFormatter={v => v.toFixed(1)} />
            <Tooltip {...TOOLTIP} formatter={(v: number) => v.toFixed(3)} labelFormatter={v => `t = ${Number(v).toFixed(3)} s`} />
            <ReferenceLine x={+analysis.tau.toFixed(4)} stroke={COLORS.caution} strokeDasharray="4 3" label={{ value: `τ = ${analysis.tau.toFixed(3)} s`, fill: COLORS.caution, fontSize: 11, position: 'insideTopRight' }} />
            <ReferenceLine x={+gd.t_stop.toFixed(4)} stroke={COLORS.muted} strokeDasharray="2 3" label={{ value: 'source off', fill: COLORS.muted, fontSize: 11, position: 'insideTopLeft' }} />
            <Line dataKey="i" name="I/I∞" stroke={COLORS.accent} dot={false} strokeWidth={2} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </figure>
      <figure className="chart">
        <figcaption>Level decay ΔIL = −1.087·A·c·t/V (dB), crossing −60 dB at T60</figcaption>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={decay} margin={{ top: 8, right: 16, bottom: 18, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="t" type="number" domain={[0, 'dataMax']} {...AXIS} tickFormatter={v => v.toFixed(2)} label={{ value: 't after stop (s)', position: 'insideBottom', offset: -8, fill: COLORS.muted, fontSize: 11 }} />
            <YAxis {...AXIS} domain={[-75, 0]} />
            <Tooltip {...TOOLTIP} formatter={(v: number) => `${v.toFixed(1)} dB`} labelFormatter={v => `t = ${Number(v).toFixed(3)} s`} />
            <ReferenceLine y={-60} stroke={COLORS.bad} strokeDasharray="4 3" label={{ value: '−60 dB', fill: COLORS.bad, fontSize: 11, position: 'insideBottomLeft' }} />
            <ReferenceLine x={+analysis.t60.toFixed(4)} stroke={COLORS.caution} strokeDasharray="4 3" label={{ value: `T60 = ${analysis.t60.toFixed(2)} s`, fill: COLORS.caution, fontSize: 11, position: 'insideTopRight' }} />
            <Line dataKey="db" name="Level" stroke={COLORS.accent} dot={false} strokeWidth={2} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </figure>
    </div>
  );
}
