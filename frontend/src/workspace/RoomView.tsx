import { useEffect, useMemo, useRef, useState } from 'react';
import type { Analysis, Catalog, Opening, Point, RoomSpec, WallId } from '../types';
import { findSlot, fitOffset, nearestWall, newOpeningId, openingSegment, wallLength } from './geometry';
import { HeatLegend, heatmapDataUrl } from './Heatmap';

interface Props {
  room: RoomSpec;
  analysis: Analysis | null;
  catalog: Catalog;
  listener: Point | null;
  onRoomEdit: (room: RoomSpec, label: string) => void;
  onListener: (p: Point) => void;
}

type Drag =
  | { kind: 'opening'; id: string; moved: boolean; startX: number; startY: number }
  | { kind: 'source'; moved: boolean; startX: number; startY: number }
  | { kind: 'floor'; x: number; y: number };

const WALL_NAMES: Record<WallId, string> = { S: 'south', N: 'north', W: 'west', E: 'east' };
const TOUCH_DRAG_THRESHOLD = 4;

function Star({ x, y, r }: { x: number; y: number; r: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${x + rr * Math.cos(a)},${y + rr * Math.sin(a)}`;
  }).join(' ');
  return <polygon points={pts} />;
}

export default function RoomView({ room, analysis, catalog, listener, onRoomEdit, onListener }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 320, h: 280 });
  const [draft, setDraft] = useState<RoomSpec | null>(null);
  const draftRef = useRef<RoomSpec | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<{ px: number; py: number; x: number; y: number } | null>(null);
  const [showHeat, setShowHeat] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);

  function updateDraft(next: RoomSpec | null) {
    draftRef.current = next;
    setDraft(next);
  }

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const sync = (w: number, h: number) => {
      if (w > 0 && h > 0) setSize({ w: Math.round(w), h: Math.round(h) });
    };
    const rect = el.getBoundingClientRect();
    sync(rect.width, rect.height);
    const ro = new ResizeObserver(([e]) => sync(e.contentRect.width, e.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const view = draft ?? room;
  const L = view.length;
  const W = view.width;
  const pad = size.w < 420 ? 28 : 34;
  const s = Math.max(4, Math.min((size.w - 2 * pad) / L, (size.h - 2 * pad) / W));
  const ox = (size.w - s * L) / 2;
  const oy = (size.h - s * W) / 2;
  const sx = (x: number) => ox + x * s;
  const sy = (y: number) => oy + (W - y) * s;

  const heatUrl = useMemo(() => (analysis ? heatmapDataUrl(analysis.heatmap) : null), [analysis]);
  const sel = view.openings.find(o => o.id === selected) ?? null;

  useEffect(() => {
    if (selected && !room.openings.some(o => o.id === selected)) setSelected(null);
  }, [room, selected]);

  function toRoom(e: React.PointerEvent): { x: number; y: number } {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left - ox) / s, y: W - (e.clientY - r.top - oy) / s };
  }

  function onPointerDown(e: React.PointerEvent, d: Drag) {
    e.stopPropagation();
    if (e.pointerType === 'touch') e.preventDefault();
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events may not have an active pointer id to capture.
    }
    dragRef.current = d;
    if (e.pointerType === 'touch') setHover(null);
  }

  function onPointerMove(e: React.PointerEvent) {
    const p = toRoom(e);
    const d = dragRef.current;
    if (!d) {
      if (e.pointerType === 'touch') return;
      const inside = p.x >= 0 && p.x <= L && p.y >= 0 && p.y <= W;
      const r = svgRef.current!.getBoundingClientRect();
      setHover(inside ? { px: e.clientX - r.left, py: e.clientY - r.top, ...p } : null);
      return;
    }
    if (d.kind === 'opening') {
      if (!d.moved && e.pointerType === 'touch' && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < TOUCH_DRAG_THRESHOLD) {
        return;
      }
      const o = room.openings.find(q => q.id === d.id)!;
      const { wall, along } = nearestWall(room, p.x, p.y);
      const off = fitOffset(room, o.id, wall, o.width, along - o.width / 2);
      if (off === null) return;
      d.moved = true;
      updateDraft({ ...room, openings: room.openings.map(q => (q.id === o.id ? { ...q, wall, offset: off } : q)) });
    } else if (d.kind === 'source') {
      if (!d.moved && e.pointerType === 'touch' && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < TOUCH_DRAG_THRESHOLD) {
        return;
      }
      d.moved = true;
      const x = Math.min(Math.max(p.x, 0.1), L - 0.1);
      const y = Math.min(Math.max(p.y, 0.1), W - 0.1);
      updateDraft({ ...room, source: { x, y } });
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const d = dragRef.current;
    dragRef.current = null;
    try {
      if (svgRef.current?.hasPointerCapture(e.pointerId)) {
        svgRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if pointer capture was already released.
    }
    if (!d) return;
    if (d.kind === 'floor') {
      const p = toRoom(e);
      if (p.x >= 0 && p.x <= L && p.y >= 0 && p.y <= W) onListener({ x: +p.x.toFixed(2), y: +p.y.toFixed(2) });
      return;
    }
    if (d.kind === 'opening' && !d.moved) {
      setSelected(d.id);
      setEditError(null);
      return;
    }
    const latest = draftRef.current;
    if (latest && d.moved) {
      if (d.kind === 'source') {
        onRoomEdit(latest, `source moved to (${latest.source.x.toFixed(1)}, ${latest.source.y.toFixed(1)}) m`);
      } else {
        const o = latest.openings.find(q => q.id === d.id)!;
        onRoomEdit(latest, `${o.label.toLowerCase()} moved to the ${WALL_NAMES[o.wall]} wall`);
        setSelected(d.id);
      }
    }
    updateDraft(null);
  }

  function onPointerCancel() {
    dragRef.current = null;
    updateDraft(null);
  }

  function addOpening(kind: 'door' | 'window') {
    const mat = catalog.materials[kind][0];
    const width = kind === 'door' ? catalog.door.width : 1.5;
    const height = kind === 'door' ? Math.min(catalog.door.height, room.height - 0.05) : Math.min(1.2, room.height - 0.5);
    const slot = findSlot(room, width, kind === 'door' ? ['E', 'W', 'S', 'N'] : ['S', 'N', 'E', 'W']);
    if (!slot) {
      setEditError(`No wall has a free ${width} m slot for a new ${kind}.`);
      return;
    }
    const o: Opening = {
      id: newOpeningId(room, kind), kind, label: mat.label, width, height,
      alpha: mat.alpha, wall: slot.wall, offset: slot.offset, gap_height: 0,
    };
    onRoomEdit({ ...room, openings: [...room.openings, o] }, `${mat.label.toLowerCase()} added`);
    setSelected(o.id);
    setEditError(null);
  }

  function editSelected(patch: Partial<Opening>, label: string) {
    if (!sel) return;
    const next = { ...sel, ...patch };
    if (next.height + next.gap_height > room.height) {
      setEditError(`Height plus gap must stay below the room height (${room.height} m).`);
      return;
    }
    const off = fitOffset(room, sel.id, sel.wall, next.width, sel.offset);
    if (off === null) {
      setEditError(`No room for a ${next.width} m opening on the ${WALL_NAMES[sel.wall]} wall.`);
      return;
    }
    setEditError(null);
    onRoomEdit({ ...room, openings: room.openings.map(o => (o.id === sel.id ? { ...next, offset: off } : o)) }, label);
  }

  function removeSelected() {
    if (!sel) return;
    onRoomEdit({ ...room, openings: room.openings.filter(o => o.id !== sel.id) }, `${sel.label.toLowerCase()} removed`);
    setSelected(null);
  }

  const hm = analysis?.heatmap;
  let hoverSpl: number | null = null;
  if (hover && hm) {
    const ix = Math.min(hm.nx - 1, Math.floor(hover.x / hm.dx));
    const iy = Math.min(hm.ny - 1, Math.floor(hover.y / hm.dy));
    hoverSpl = hm.values[iy * hm.nx + ix];
  }
  const rc = analysis?.critical_distance;
  const src = view.source;
  const mats = sel ? catalog.materials[sel.kind] : [];
  const selMat = sel ? mats.find(m => m.alpha === sel.alpha && m.label === sel.label)?.id ?? '' : '';

  return (
    <div className="room-view">
      <div className="room-toolbar">
        <button className="btn btn-sm" onClick={() => addOpening('door')}>Add door</button>
        <button className="btn btn-sm" onClick={() => addOpening('window')}>Add window</button>
        <label className="toggle">
          <input type="checkbox" checked={showHeat} onChange={e => setShowHeat(e.target.checked)} />
          SPL heatmap
        </label>
        {hm && showHeat && <HeatLegend hm={hm} />}
        <span className="room-hint">Drag doors and windows to any wall. Drag the star to move the lecturer. Click the floor to place the listener.</span>
      </div>

      {sel && (
        <div className="opening-editor" role="group" aria-label={`Edit ${sel.label}`}>
          <strong>{sel.kind === 'door' ? 'Door' : 'Window'} on the {WALL_NAMES[sel.wall]} wall</strong>
          <label>
            Width
            <input type="number" min={0.3} max={wallLength(room, sel.wall)} step={0.1} value={+sel.width.toFixed(2)}
              onChange={e => { const v = parseFloat(e.target.value); if (v > 0) editSelected({ width: v }, `${sel.label.toLowerCase()} width → ${v} m`); }} />
            m
          </label>
          <label>
            Height
            <input type="number" min={0.3} max={room.height} step={0.1} value={+sel.height.toFixed(2)}
              onChange={e => { const v = parseFloat(e.target.value); if (v > 0) editSelected({ height: v }, `${sel.label.toLowerCase()} height → ${v} m`); }} />
            m
          </label>
          <label>
            Material
            <select value={selMat} onChange={e => {
              const m = mats.find(q => q.id === e.target.value)!;
              editSelected({ alpha: m.alpha, label: m.label }, `${sel.label.toLowerCase()} → ${m.label.toLowerCase()}`);
            }}>
              {selMat === '' && <option value="">{sel.label} (α {sel.alpha})</option>}
              {mats.map(m => <option key={m.id} value={m.id}>{m.label} (α {m.alpha})</option>)}
            </select>
          </label>
          {sel.kind === 'door' && (
            <label>
              Gap
              <select value={sel.gap_height > 0 ? 'gap' : 'none'}
                onChange={e => editSelected({ gap_height: e.target.value === 'gap' ? 0.015 : 0 }, `door gap → ${e.target.value === 'gap' ? '1.5 cm' : 'none'}`)}>
                <option value="none">None</option>
                <option value="gap">1.5 cm (α 1.0)</option>
              </select>
            </label>
          )}
          <button className="btn btn-sm btn-danger" onClick={removeSelected}>Remove</button>
          <button className="btn btn-sm" onClick={() => { setSelected(null); setEditError(null); }}>Done</button>
        </div>
      )}
      {editError && <div className="sp-error room-error">{editError}</div>}

      <div className="room-canvas" ref={boxRef}>
        <svg
          ref={svgRef}
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w} ${size.h}`}
          role="img"
          aria-label={`Plan of a ${L} by ${W} metre room`}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={() => setHover(null)}
        >
          <rect
            className="room-floor"
            x={sx(0)} y={sy(W)} width={L * s} height={W * s}
            onPointerDown={e => onPointerDown(e, { kind: 'floor', ...toRoom(e) })}
          />
          {showHeat && heatUrl && (
            <image href={heatUrl} x={sx(0)} y={sy(W)} width={L * s} height={W * s} preserveAspectRatio="none" pointerEvents="none" />
          )}
          <rect className="room-walls" x={sx(0)} y={sy(W)} width={L * s} height={W * s} pointerEvents="none" />

          <text className="room-dim" x={sx(L / 2)} y={sy(0) + 20} textAnchor="middle">L = {L} m</text>
          <text className="room-dim" x={sx(0) - 12} y={sy(W / 2)} textAnchor="middle" transform={`rotate(-90 ${sx(0) - 12} ${sy(W / 2)})`}>W = {W} m</text>
          {(['S', 'N', 'W', 'E'] as WallId[]).map(w => {
            const pos = { S: [sx(L) + 8, sy(0) + 4], N: [sx(L) + 8, sy(W) + 4], W: [sx(0) - 4, sy(W) - 8], E: [sx(L) + 4, sy(W) - 8] }[w];
            return <text key={w} className="room-wall-label" x={pos[0]} y={pos[1]}>{w}</text>;
          })}

          {rc !== undefined && (
            <circle className="rc-circle" cx={sx(src.x)} cy={sy(src.y)} r={rc * s} pointerEvents="none">
              <title>Critical distance r_c = {rc.toFixed(2)} m</title>
            </circle>
          )}
          {listener && (
            <g pointerEvents="none">
              <line className="listener-line" x1={sx(src.x)} y1={sy(src.y)} x2={sx(listener.x)} y2={sy(listener.y)} />
              <circle className="listener-mark" cx={sx(listener.x)} cy={sy(listener.y)} r={7} />
              <circle className="listener-dot" cx={sx(listener.x)} cy={sy(listener.y)} r={2} />
            </g>
          )}

          {view.openings.map(o => {
            const g = openingSegment(view, o);
            const cls = `opening opening--${o.kind}${o.id === selected ? ' is-selected' : ''}`;
            return (
              <g key={o.id} className={cls}
                tabIndex={0}
                role="button"
                aria-label={`${o.label}, ${o.width.toFixed(2)} by ${o.height.toFixed(2)} m on the ${WALL_NAMES[o.wall]} wall`}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(o.id); } }}
                onPointerDown={e => onPointerDown(e, { kind: 'opening', id: o.id, moved: false, startX: e.clientX, startY: e.clientY })}>
                <line className="opening-hit" x1={sx(g.x1)} y1={sy(g.y1)} x2={sx(g.x2)} y2={sy(g.y2)} />
                <line className="opening-seg" x1={sx(g.x1)} y1={sy(g.y1)} x2={sx(g.x2)} y2={sy(g.y2)} />
                {o.kind === 'door' && o.gap_height > 0 && (
                  <circle className="opening-gap" cx={(sx(g.x1) + sx(g.x2)) / 2} cy={(sy(g.y1) + sy(g.y2)) / 2} r={2.5} />
                )}
              </g>
            );
          })}

          <g className="source-star" tabIndex={0} role="button" aria-label={`Lecturer at ${src.x.toFixed(1)}, ${src.y.toFixed(1)} m`}
            onPointerDown={e => onPointerDown(e, { kind: 'source', moved: false, startX: e.clientX, startY: e.clientY })}>
            <circle className="source-hit" cx={sx(src.x)} cy={sy(src.y)} r={22} />
            <Star x={sx(src.x)} y={sy(src.y)} r={11} />
          </g>
        </svg>
        {hover && hoverSpl !== null && showHeat && !dragRef.current && (
          <div
            className="room-tooltip"
            style={{
              left: Math.max(8, Math.min(hover.px + 14, size.w - 170)),
              top: Math.max(8, Math.min(hover.py + 14, size.h - 34)),
            }}
          >
            {hoverSpl.toFixed(1)} dB at r = {Math.hypot(hover.x - src.x, hover.y - src.y).toFixed(2)} m
          </div>
        )}
      </div>
    </div>
  );
}
