import { useEffect, useRef, useState } from 'react';
import { analyze, getCatalog, roomFromAnswers } from '../api';
import type { Analysis, Catalog, Overrides, Point, RoomSpec, WizardAnswers } from '../types';
import AbsorptionBreakdown from '../analysis/AbsorptionBreakdown';
import FieldVsDistance from '../analysis/FieldVsDistance';
import GrowthDecay from '../analysis/GrowthDecay';
import SolutionPanel from '../solution/SolutionPanel';
import VoicePanel from '../voice/VoicePanel';
import RoomView from './RoomView';
import SidePanel, { type SliderKey } from './SidePanel';
import TopBar from './TopBar';

export type WorkspaceStart =
  | { kind: 'answers'; answers: WizardAnswers }
  | { kind: 'preset'; room: RoomSpec; note?: string | null; printed?: string };

// Answers that rebuild the door/window layout; any other answer keeps the user's edited openings.
const LAYOUT_KEYS = new Set(['size', 'doors', 'door_gap', 'windows', 'curtains', 'length', 'width', 'height']);
type Tab = 'growth' | 'absorption' | 'field';
const TABS: Array<[Tab, string]> = [['growth', 'Growth & decay'], ['absorption', 'Absorption'], ['field', 'Field vs distance']];

function inside(room: RoomSpec, p: Point) {
  return p.x >= 0 && p.x <= room.length && p.y >= 0 && p.y <= room.width;
}

export default function Workspace({ start }: { start: WorkspaceStart }) {
  const preset = start.kind === 'preset';
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [answers, setAnswers] = useState<WizardAnswers>(start.kind === 'answers' ? start.answers : {});
  const [overrides, setOverrides] = useState<Overrides>({});
  const [room, setRoom] = useState<RoomSpec | null>(preset ? start.room : null);
  const [listener, setListener] = useState<Point | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [changeLabel, setChangeLabel] = useState('initial room');
  const [tab, setTab] = useState<Tab>('absorption');
  const edited = useRef(false);
  const lastKey = useRef<string>('');

  useEffect(() => {
    const ctrl = new AbortController();
    getCatalog(ctrl.signal).then(setCatalog).catch(() => {});
    return () => ctrl.abort();
  }, []);

  // Answers mode: rebuild the room from the answers and slider overrides.
  useEffect(() => {
    if (preset) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const next = await roomFromAnswers(answers, overrides, ctrl.signal);
        setRoom(prev => {
          if (!prev) return next;
          const keepOpenings = edited.current && !LAYOUT_KEYS.has(lastKey.current);
          if (!keepOpenings) edited.current = false;
          return {
            ...next,
            source: inside(next, prev.source) ? prev.source : next.source,
            openings: keepOpenings ? prev.openings : next.openings,
          };
        });
        setError(null);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError((e as Error).message);
      }
    }, 150);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [answers, overrides, preset]);

  // Every room, source or listener change re-runs the analysis (SC-002).
  useEffect(() => {
    if (!room) return;
    if (listener && !inside(room, listener)) { setListener(null); return; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      analyze(room, listener, ctrl.signal)
        .then(a => { setAnalysis(a); setError(null); })
        .catch(e => { if ((e as Error).name !== 'AbortError') setError((e as Error).message); });
    }, 60);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [room, listener]);

  function onAnswer(qid: string, optId: string, label: string) {
    setChangeLabel(label);
    lastKey.current = qid;
    if (!preset) { setAnswers(a => ({ ...a, [qid]: optId })); return; }
    const opt = catalog?.questions.find(q => q.id === qid)?.options.find(o => o.id === optId);
    if (!opt || !room) return;
    const v = opt.value as { alpha: number; label: string };
    setRoom({ ...room, [qid]: { label: v.label, alpha: v.alpha } });
  }

  function onSlider(key: SliderKey, value: number, label: string) {
    setChangeLabel(label);
    lastKey.current = key;
    if (!preset) { setOverrides(o => ({ ...o, [key]: value })); return; }
    if (room) setRoom({ ...room, [key]: value });
  }

  function onRoomEdit(next: RoomSpec, label: string) {
    if (next.openings !== room?.openings) edited.current = true;
    setChangeLabel(label);
    setRoom(next);
  }

  function onListener(p: Point) {
    setChangeLabel(`listener moved to (${p.x.toFixed(1)}, ${p.y.toFixed(1)}) m`);
    setListener(p);
  }

  if (!catalog || !room) {
    return <div className="screen-placeholder">{error ?? 'Building the room…'}</div>;
  }

  return (
    <div className="workspace">
      <TopBar analysis={analysis} room={room} />
      {error && <div className="ws-error" role="alert">{error}</div>}
      <div className="ws-grid">
        <SidePanel catalog={catalog} answers={answers} overrides={overrides} room={room}
          preset={preset} onAnswer={onAnswer} onSlider={onSlider} />

        <div className="ws-center">
          <RoomView room={room} analysis={analysis} catalog={catalog} listener={listener}
            onRoomEdit={onRoomEdit} onListener={onListener} />
          <div className="analysis">
            <div className="tabs" role="tablist" aria-label="Analysis views">
              {TABS.map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} className={`tab${tab === id ? ' active' : ''}`}
                  onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
            <div className="tab-body" role="tabpanel">
              {analysis && tab === 'growth' && <GrowthDecay analysis={analysis} />}
              {analysis && tab === 'absorption' && <AbsorptionBreakdown analysis={analysis} />}
              {analysis && tab === 'field' && (
                <FieldVsDistance curve={analysis.field_curve} rc={analysis.critical_distance} corners={analysis.corners}
                  marks={analysis.listener ? [{ r: Math.max(analysis.listener.distance, 0.5), spl: analysis.listener.spl, label: 'listener' }] : []} />
              )}
            </div>
          </div>
        </div>

        <div className="ws-right">
          <VoicePanel room={room} listener={listener} readout={analysis?.listener ?? null} changeLabel={changeLabel} />
          {analysis && (
            <SolutionPanel steps={analysis.solution}>
              {start.kind === 'preset' && start.printed && (
                <div className="printed-compare">
                  <p><strong>Sada (from the lecture's inputs):</strong> A = {analysis.absorption_total.toFixed(2)} m², T = {analysis.t60.toFixed(2)} s</p>
                  <p><strong>Lecture printed:</strong> {start.printed}</p>
                  {start.note && <p className="solution-note">{start.note}</p>}
                </div>
              )}
            </SolutionPanel>
          )}
        </div>
      </div>
    </div>
  );
}
