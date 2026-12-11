import type { Catalog, Overrides, RoomSpec, WizardAnswers } from '../types';

export type SliderKey = keyof Overrides;

interface Props {
  catalog: Catalog;
  answers: WizardAnswers;
  overrides: Overrides;
  room: RoomSpec;
  preset: boolean;
  onAnswer: (qid: string, optId: string, label: string) => void;
  onSlider: (key: SliderKey, value: number, label: string) => void;
}

const SECTIONS: Array<{ label: string; qids: string[] }> = [
  { label: 'Room', qids: ['room_type', 'size'] },
  { label: 'Surfaces', qids: ['floor', 'ceiling', 'walls', 'curtains'] },
  { label: 'Openings', qids: ['doors', 'door_gap', 'windows'] },
  { label: 'People', qids: ['seating', 'occupancy'] },
  { label: 'Source', qids: ['speaker', 'source_position'] },
];
const SURFACES = new Set(['floor', 'ceiling', 'walls']);

export default function SidePanel({ catalog, answers, overrides, room, preset, onAnswer, onSlider }: Props) {
  const qMap = new Map(catalog.questions.map(q => [q.id, q]));
  const sliders: Array<{ key: SliderKey; label: string; min: number; max: number; step: number; unit: string }> = [
    { key: 'length', label: 'Length', min: 2, max: 50, step: 0.1, unit: 'm' },
    { key: 'width', label: 'Width', min: 2, max: 50, step: 0.1, unit: 'm' },
    { key: 'height', label: 'Height', min: 2, max: 15, step: 0.1, unit: 'm' },
    { key: 'occupants', label: 'Occupants', min: 0, max: room.seating.seats, step: 1, unit: '' },
    { key: 'lw', label: 'L_W', min: 50, max: 120, step: 1, unit: 'dB' },
  ];

  return (
    <aside className="side-panel" aria-label="Room settings">
      {preset && (
        <p className="sp-preset">
          Lecture preset: surfaces and sliders stay editable; the other answers are fixed by the problem.
        </p>
      )}
      {SECTIONS.map(sec => (
        <div key={sec.label} className="sp-section">
          <div className="sp-section-label">{sec.label}</div>
          {sec.qids.map(qid => {
            const q = qMap.get(qid);
            if (!q) return null;
            const presetSurface = preset && SURFACES.has(qid);
            const surface = presetSurface ? (room[qid as 'floor'] as { label: string; alpha: number }) : null;
            const match = surface && q.options.find(o => (o.value as { alpha: number }).alpha === surface.alpha
              && (o.value as { label: string }).label === surface.label);
            const selId = presetSurface ? (match?.id ?? '__preset') : (answers[qid] ?? q.default ?? q.options[0].id);
            const disabled = preset && !presetSurface;
            return (
              <div key={qid} className="sp-row">
                <label className="sp-label" htmlFor={`sp-${qid}`}>{q.label}</label>
                <select id={`sp-${qid}`} className="sp-select" value={selId} disabled={disabled}
                  onChange={e => {
                    const prev = q.options.find(o => o.id === selId)?.label ?? surface?.label ?? '';
                    const next = q.options.find(o => o.id === e.target.value)!;
                    onAnswer(qid, next.id, `${q.label.toLowerCase()}: ${prev.toLowerCase()} → ${next.label.toLowerCase()}`);
                  }}>
                  {selId === '__preset' && surface && <option value="__preset">{surface.label} (α {surface.alpha})</option>}
                  {q.options.map(opt => {
                    const a = (opt.value as { alpha?: number | null }).alpha;
                    return <option key={opt.id} value={opt.id}>{opt.label}{SURFACES.has(qid) && typeof a === 'number' ? ` (α ${a})` : ''}</option>;
                  })}
                </select>
              </div>
            );
          })}
        </div>
      ))}

      <div className="sp-section">
        <div className="sp-section-label">Fine-tune</div>
        {sliders.map(({ key, label, min, max, step, unit }) => {
          if (key === 'occupants' && max === 0) return null;
          const val = preset ? (room[key] as number) : (overrides[key] ?? (room[key] as number));
          return (
            <div key={key} className="sp-slider-row">
              <label htmlFor={`sp-ov-${key}`}>{label}</label>
              <input id={`sp-ov-${key}`} type="range" min={min} max={max} step={step} value={val}
                onChange={e => {
                  const v = parseFloat(e.target.value);
                  onSlider(key, v, `${label.toLowerCase()}: ${val} → ${v}${unit ? ` ${unit}` : ''}`);
                }} />
              <output htmlFor={`sp-ov-${key}`}>{Number.isInteger(val) ? val : val.toFixed(1)}{unit && ` ${unit}`}</output>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
