import type { Analysis, RoomSpec } from '../types';

export default function TopBar({ analysis, room }: { analysis: Analysis | null; room: RoomSpec }) {
  const m = (label: string, value: string, title: string) => (
    <div className="metric" title={title}>
      <span className="metric-label">{label}</span>
      <span className="metric-value">{analysis ? value : '—'}</span>
    </div>
  );
  return (
    <div className="topbar">
      <div className="topbar-room">
        <span className="topbar-name">{room.name}</span>
        <span className="topbar-dims">{room.length} × {room.width} × {room.height} m</span>
      </div>
      <div className="topbar-metrics">
        {analysis && <>
          {m('V', `${analysis.volume.toFixed(1)} m³`, 'Volume V = L·W·H')}
          {m('A', `${analysis.absorption_total.toFixed(2)} m²`, 'Absorption A = Σ Sᵢαᵢ (Eq. 11.3)')}
          {m('ᾱ', analysis.alpha_mean.toFixed(3), 'Average absorption coefficient ᾱ = A/S (Eq. 11.3)')}
          {m('T60', `${analysis.t60.toFixed(2)} s`, 'Sabine T = 0.161 V/A (Eq. 11.14)')}
          {m('R', `${analysis.room_constant.toFixed(1)} m²`, 'Room constant R = Sᾱ/(1 − ᾱ)')}
          {m('r_c', `${analysis.critical_distance.toFixed(2)} m`, 'Critical distance r_c = √(QR/16π), derived')}
        </>}
      </div>
      {analysis && (
        <span className="verdict verdict--topbar" data-tone={analysis.verdict.tone}>
          {analysis.verdict.label}
          <span className="verdict-band">target {analysis.verdict.band[0]}–{analysis.verdict.band[1]} s</span>
        </span>
      )}
    </div>
  );
}
