import { useEffect, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Analysis } from '../types';
import { AXIS, COLORS, GRID, TOOLTIP } from './chartTheme';

export default function AbsorptionBreakdown({ analysis }: { analysis: Analysis }) {
  const ref = useRef<HTMLElement>(null);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setNarrow(el.clientWidth < 460);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const data = analysis.breakdown.map(e => ({
    id: e.element,
    name: e.element === analysis.treat_first ? `${e.label} (treat first)` : e.label,
    share: +(e.share * 100).toFixed(2),
    absorption: e.absorption,
    area: e.area,
    alpha: e.alpha,
  }));
  const tf = analysis.breakdown.find(e => e.element === analysis.treat_first);
  return (
    <figure className="chart" ref={ref}>
      <figcaption>
        Share of A = {analysis.absorption_total.toFixed(2)} m² Sabine per element.
        {tf && <> Treat first: <strong>{tf.label}</strong>, largest reflecting area S(1 − α) = {tf.reflected.toFixed(1)} m².</>}
      </figcaption>
      <ResponsiveContainer width="100%" height={Math.max(160, data.length * 30 + 30)}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: narrow ? 44 : 56, bottom: 4, left: 4 }}>
          <CartesianGrid {...GRID} horizontal={false} />
          <XAxis type="number" {...AXIS} unit="%" />
          <YAxis type="category" dataKey="name" {...AXIS} width={narrow ? 124 : 190} />
          <Tooltip {...TOOLTIP} cursor={{ fill: COLORS.hoverFill }}
            formatter={(_v, _n, p) => {
              const d = p.payload as (typeof data)[number];
              return [`${d.absorption.toFixed(3)} m² Sabine (${d.area.toFixed(3)} m² × α ${d.alpha})`, `${d.share.toFixed(1)}%`];
            }} />
          <Bar dataKey="share" isAnimationActive={false}>
            {data.map(d => <Cell key={d.id} fill={d.id === analysis.treat_first ? COLORS.caution : COLORS.accent} />)}
            <LabelList dataKey="share" position="right" fill={COLORS.text} fontSize={11} formatter={(v: number) => `${v.toFixed(1)}%`} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
