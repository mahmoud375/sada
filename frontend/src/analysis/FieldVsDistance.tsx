import { CartesianGrid, Legend, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { CornerSPL, FieldPoint } from '../types';
import { AXIS, COLORS, GRID, TOOLTIP } from './chartTheme';

interface Props {
  curve: FieldPoint[];
  rc: number;
  corners?: CornerSPL[];
  marks?: Array<{ r: number; spl: number; label: string }>;
}

export default function FieldVsDistance({ curve, rc, corners, marks = [] }: Props) {
  const data = curve.map(p => ({ r: p.r, direct: p.direct, reverberant: p.reverberant, total: p.total }));
  return (
    <div className="chart-pair">
      <figure className="chart chart--wide">
        <figcaption>L_p = L_W + 10 log(Q/(4πr²) + 4/R): direct and reverberant parts meet at r_c = {rc.toFixed(2)} m</figcaption>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 18, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="r" type="number" scale="log" domain={['dataMin', 'dataMax']} {...AXIS}
              ticks={[0.5, 1, 2, 3, 5, 10, 12, 20, 30, 50, 100].filter(t => t >= data[0].r && t <= data[data.length - 1].r)}
              label={{ value: 'r (m, log)', position: 'insideBottom', offset: -8, fill: COLORS.muted, fontSize: 11 }} />
            <YAxis {...AXIS} domain={['auto', 'auto']} unit=" dB" width={62} />
            <Tooltip {...TOOLTIP} formatter={(v: number) => `${v.toFixed(1)} dB`} labelFormatter={v => `r = ${Number(v).toFixed(2)} m`} />
            <Legend verticalAlign="top" height={26} wrapperStyle={{ fontSize: 12, color: COLORS.muted }} />
            <ReferenceLine x={rc} stroke={COLORS.caution} strokeDasharray="4 3" label={{ value: 'r_c', fill: COLORS.caution, fontSize: 11, position: 'insideTopRight' }} />
            <Line dataKey="direct" name="Direct" stroke={COLORS.good} dot={false} strokeDasharray="5 3" isAnimationActive={false} />
            <Line dataKey="reverberant" name="Reverberant" stroke={COLORS.muted} dot={false} strokeDasharray="5 3" isAnimationActive={false} />
            <Line dataKey="total" name="Total" stroke={COLORS.accent} dot={false} strokeWidth={2} isAnimationActive={false} />
            {marks.map(m => (
              <ReferenceDot key={m.label} x={m.r} y={m.spl} r={5} fill={COLORS.bad} stroke="none"
                label={{ value: m.label, fill: COLORS.text, fontSize: 11, position: 'top' }} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </figure>
      {corners && (
        <table className="data-table corners">
          <caption>SPL at the room corners</caption>
          <thead><tr><th>Corner (x, y)</th><th>SPL</th></tr></thead>
          <tbody>
            {corners.map(c => (
              <tr key={`${c.x},${c.y}`}><td>({c.x}, {c.y}) m</td><td>{c.spl.toFixed(1)} dB</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
