import { useState, useEffect, useRef } from 'react';
import { getCatalog, roomFromAnswers } from '../api';
import type { Catalog, CatalogOption, RoomSpec, WizardAnswers } from '../types';

interface Props {
  initialAnswers?: WizardAnswers;
  onComplete: (answers: WizardAnswers) => void;
}

const ALPHA_QUESTIONS = new Set(['floor', 'ceiling', 'walls', 'curtains', 'doors', 'windows', 'seating']);

function getAlphaDisplay(qid: string, opt: CatalogOption): string | null {
  const v = opt.value as Record<string, unknown>;
  if (qid === 'curtains' && opt.id === 'none') return null;
  if (qid === 'windows' && opt.id === 'no_windows') return null;
  if (typeof v.alpha === 'number' && v.alpha > 0) return `α = ${v.alpha}`;
  if (typeof v.empty_alpha === 'number' && v.empty_alpha > 0) return `α_empty = ${v.empty_alpha}`;
  return null;
}

/** FR-002 numbering: twelve questions, with #7 split into 7a doors and 7b door gap. */
function questionNumber(ids: string[], idx: number): string {
  const doors = ids.indexOf('doors');
  if (doors < 0 || idx < doors) return String(idx + 1);
  if (idx === doors) return `${doors + 1}a`;
  if (ids[idx] === 'door_gap') return `${doors + 1}b`;
  return String(idx);
}

export default function Wizard({ initialAnswers, onComplete }: Props) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<WizardAnswers>(initialAnswers ?? {});
  const [summaryRoom, setSummaryRoom] = useState<RoomSpec | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [step]);

  useEffect(() => {
    const ctrl = new AbortController();
    getCatalog(ctrl.signal).then(cat => {
      setCatalog(cat);
      if (!initialAnswers) {
        const defaults: WizardAnswers = {};
        for (const q of cat.questions) {
          defaults[q.id] = q.default ?? q.options[0].id;
        }
        setAnswers(defaults);
      }
    }).catch(() => {});
    return () => ctrl.abort();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch derived room data when the summary screen is shown
  useEffect(() => {
    if (!catalog || step < catalog.questions.length) {
      setSummaryRoom(null);
      return;
    }
    const ctrl = new AbortController();
    roomFromAnswers(answers, {}, ctrl.signal).then(setSummaryRoom).catch(() => {});
    return () => ctrl.abort();
  }, [step, answers, catalog]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!catalog) {
    return <div className="screen-placeholder">Loading room catalog…</div>;
  }

  const questions = catalog.questions;
  const isSummary = step >= questions.length;
  const progress = step / questions.length;

  function select(qid: string, optId: string) {
    setAnswers(a => ({ ...a, [qid]: optId }));
  }

  if (isSummary) {
    return (
      <div className="wizard">
        <div className="wizard-card">
          <div className="wizard-header">
            <div className="wizard-progress">
              <div className="wizard-progress-fill" style={{ width: '100%' }} />
            </div>
            <div className="wizard-step-label">Review &amp; confirm</div>
            <h2>Room summary</h2>
          </div>
          <div className="wizard-body" ref={bodyRef}>
            <div className="wizard-summary">
              {questions.map((q, idx) => {
                const selId = answers[q.id] ?? q.options[0].id;
                const opt = q.options.find(o => o.id === selId) ?? q.options[0];
                return (
                  <button
                    key={q.id}
                    className="summary-row"
                    onClick={() => setStep(idx)}
                    title={`Edit: ${q.label}`}
                  >
                    <span className="summary-row-label">{q.label}</span>
                    <span className="summary-row-value">
                      {opt.label}
                      {q.id === 'curtains' && opt.id !== 'none' && answers.windows === 'no_windows' && ' (no effect: no windows)'}
                    </span>
                  </button>
                );
              })}
              {summaryRoom && (
                <div className="summary-row summary-row--derived">
                  <span className="summary-row-label">Seats (derived)</span>
                  <span className="summary-row-value">{summaryRoom.seating.seats}</span>
                </div>
              )}
              {summaryRoom && (
                <div className="summary-row summary-row--derived">
                  <span className="summary-row-label">Occupants (derived)</span>
                  <span className="summary-row-value">{summaryRoom.occupants}</span>
                </div>
              )}
            </div>
          </div>
          <div className="wizard-nav">
            <button className="btn" onClick={() => setStep(questions.length - 1)}>
              Back
            </button>
            <button className="btn btn-primary" onClick={() => onComplete(answers)}>
              Build room
            </button>
          </div>
        </div>
      </div>
    );
  }

  const q = questions[step];
  const selectedId = answers[q.id] ?? q.options[0].id;

  return (
    <div className="wizard">
      <div className="wizard-card">
        <div className="wizard-header">
          <div className="wizard-progress">
            <div className="wizard-progress-fill" style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="wizard-step-label">
            Question {questionNumber(questions.map(x => x.id), step)} of {questions.some(x => x.id === 'door_gap') ? questions.length - 1 : questions.length}
          </div>
          <h2>{q.label}</h2>
        </div>
        <div className="wizard-body" ref={bodyRef}>
          <div className="wizard-question">
            <div className="radio-cards" role="radiogroup" aria-label={q.label}>
              {q.options.map(opt => {
                const alphaStr = getAlphaDisplay(q.id, opt);
                const isSelected = opt.id === selectedId;
                return (
                  <button
                    key={opt.id}
                    role="radio"
                    aria-checked={isSelected}
                    className="radio-card"
                    onClick={() => select(q.id, opt.id)}
                    onKeyDown={e => {
                      const idx = q.options.indexOf(opt);
                      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        select(q.id, q.options[(idx + 1) % q.options.length].id);
                      }
                      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        select(q.id, q.options[(idx - 1 + q.options.length) % q.options.length].id);
                      }
                    }}
                  >
                    <span className="radio-card__indicator" aria-hidden="true" />
                    <span className="radio-card__content">
                      <span className="radio-card__label">{opt.label}</span>
                      {alphaStr && <span className="radio-card__value">{alphaStr}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
            {ALPHA_QUESTIONS.has(q.id) && (
              <p className="wizard-alpha-note">
                α = absorption coefficient: 0 is fully reflective, 1 is fully absorptive.
              </p>
            )}
          </div>
        </div>
        <div className="wizard-nav">
          <button className="btn" disabled={step === 0} onClick={() => setStep(s => s - 1)}>
            Back
          </button>
          <button className="btn btn-primary" onClick={() => setStep(s => s + 1)}>
            {step === questions.length - 1 ? 'Review' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
