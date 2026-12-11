import { useEffect, useState } from 'react';
import { field, getVerification } from '../api';
import type { FieldResponse, RoomSpec, VerificationPreset } from '../types';
import FieldVsDistance from '../analysis/FieldVsDistance';
import SolutionPanel from '../solution/SolutionPanel';

interface Props {
  onOpen: (room: RoomSpec, note: string | null, printed: string) => void;
}

function fmt(v: number | null | undefined, p: number) {
  return v === null || v === undefined ? '—' : v.toFixed(p);
}

function PresetTable({ p }: { p: VerificationPreset }) {
  return (
    <div className="table-scroll">
      <table className="data-table verify-table">
        <thead>
          <tr><th>Quantity</th><th>Lecture printed</th><th>Sada computed</th><th>Reference</th><th>Check</th><th>Note</th></tr>
        </thead>
        <tbody>
          {p.rows.map(r => (
            <tr key={r.quantity} className={r.printed != null && round(r.printed, r.precision) !== round(r.computed, r.precision) ? 'row-differs' : ''}>
              <td>{r.quantity}</td>
              <td>{fmt(r.printed, r.precision)}{r.printed != null && ` ${r.unit}`}</td>
              <td><strong>{fmt(r.computed, r.precision)}</strong> {r.unit}</td>
              <td>{fmt(r.golden, r.precision)}</td>
              <td><span className={`pass-mark ${r.pass ? 'is-pass' : 'is-fail'}`}>{r.pass ? '✓ pass' : '✗ fail'}</span></td>
              <td className="note-cell">{r.note ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function round(v: number, p: number) {
  return Math.round(v * 10 ** p) / 10 ** p;
}

function Problem3Mode({ preset }: { preset: VerificationPreset }) {
  const base = preset.params ?? { lw: 108, q: 2, R: 725 };
  const [lw, setLw] = useState(base.lw);
  const [q, setQ] = useState(base.q);
  const [R, setR] = useState(base.R);
  const [r, setRr] = useState(12);
  const [res, setRes] = useState<{ at: FieldResponse; m3: number; m12: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const [at, a3, a12] = await Promise.all([r, 3, 12].map(d => field({ lw, q, R, r: d, r_max: 30 }, ctrl.signal)));
        setRes({ at, m3: a3.point.total, m12: a12.point.total });
        setErr(null);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setErr((e as Error).message);
      }
    }, 120);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [lw, q, R, r]);

  return (
    <div className="p3">
      <div className="p3-inputs" role="group" aria-label="Problem 3 inputs">
        <label>L_W <input type="number" min={50} max={130} step={1} value={lw} onChange={e => setLw(+e.target.value)} /> dB(A)</label>
        <label>Q
          <select value={q} onChange={e => setQ(+e.target.value)}>
            <option value={2}>2 (on a hard floor, Eq. 11.24)</option>
            <option value={1}>1 (free space, Eq. 11.23)</option>
          </select>
        </label>
        <label>R <input type="number" min={1} step={1} value={R} onChange={e => setR(+e.target.value)} /> m²</label>
        <label className="p3-distance">r
          <input type="range" min={0.5} max={30} step={0.1} value={r} onChange={e => setRr(+e.target.value)} />
          <output>{r.toFixed(1)} m</output>
        </label>
        <button className="btn btn-sm" onClick={() => { setLw(base.lw); setQ(base.q); setR(base.R); setRr(12); }}>Reset to the lecture's values</button>
      </div>
      {err && <div className="sp-error">{err}</div>}
      {res && (
        <>
          <p className="p3-result">
            L_p at {r.toFixed(1)} m = <strong>{res.at.point.total.toFixed(1)} dB(A)</strong>
            <span className="p3-sub">at 3 m: {res.m3.toFixed(1)} dB(A), at 12 m: {res.m12.toFixed(1)} dB(A), r_c = {res.at.critical_distance.toFixed(2)} m</span>
          </p>
          <FieldVsDistance curve={res.at.curve} rc={res.at.critical_distance}
            marks={[{ r: 3, spl: res.m3, label: '3 m' }, { r: 12, spl: res.m12, label: '12 m' },
              ...(r !== 3 && r !== 12 ? [{ r, spl: res.at.point.total, label: `${r.toFixed(1)} m` }] : [])]} />
          <SolutionPanel steps={res.at.solution} title="Solution at the chosen distance" />
        </>
      )}
    </div>
  );
}

export default function Verification({ onOpen }: Props) {
  const [presets, setPresets] = useState<VerificationPreset[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    getVerification(ctrl.signal).then(setPresets).catch(e => { if ((e as Error).name !== 'AbortError') setErr((e as Error).message); });
    return () => ctrl.abort();
  }, []);

  if (err) return <div className="screen-placeholder">{err}</div>;
  if (!presets) return <div className="screen-placeholder">Computing the lecture problems…</div>;

  return (
    <div className="verify">
      {presets.map(p => {
        const passed = p.rows.filter(r => r.pass).length;
        const A = p.rows.find(r => r.quantity === 'Total absorption A');
        const T = p.rows.find(r => r.quantity === 'T60');
        return (
          <section key={p.id} className="verify-preset" aria-labelledby={`h-${p.id}`}>
            <header className="verify-head">
              <div>
                <h2 id={`h-${p.id}`}>{p.title}</h2>
                <p className="verify-source">{p.source}</p>
              </div>
              <span className={`pass-mark ${passed === p.rows.length ? 'is-pass' : 'is-fail'}`}>
                {passed} of {p.rows.length} rows pass
              </span>
              {p.room && (
                <button className="btn btn-primary" onClick={() => onOpen(p.room!, p.note ?? null,
                  `A = ${A?.printed?.toFixed(2)} m², T = ${T?.printed?.toFixed(2)} s (text says 0.44 s)`)}>
                  Open in workspace
                </button>
              )}
            </header>
            {A && T && (
              <div className="printed-compare printed-compare--big">
                <p><strong>Sada, computed from the lecture's inputs:</strong> A = {A.computed.toFixed(2)} m², T = {T.computed.toFixed(2)} s</p>
                <p><strong>Lecture printed:</strong> A = {A.printed?.toFixed(2)} m², T = {T.printed?.toFixed(2)} s (text says 0.44 s)</p>
              </div>
            )}
            {p.note && <p className="verify-note">{p.note}</p>}
            <div className="verify-body">
              <PresetTable p={p} />
              {p.id === 'problem3' ? <Problem3Mode preset={p} /> : <SolutionPanel steps={p.solution} />}
            </div>
          </section>
        );
      })}
    </div>
  );
}
