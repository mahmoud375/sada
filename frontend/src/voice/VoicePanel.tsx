import { useEffect, useRef, useState } from 'react';
import { getTestSignal, render } from '../api';
import type { ListenerReadout, Point, RoomSpec } from '../types';
import { encodeWav } from '../wav';
import Waveform from './Waveform';

interface Props {
  room: RoomSpec;
  listener: Point | null;
  readout: ListenerReadout | null;
  changeLabel: string;
}

interface Take {
  buffer: AudioBuffer;
  peak: number;
  label: string;
  readout: ListenerReadout;
}

const MAX_REC_MS = 30_000;
let sharedCtx: AudioContext | null = null;
function audioCtx(): AudioContext {
  sharedCtx ??= new AudioContext();
  return sharedCtx;
}

export default function VoicePanel({ room, listener, readout, changeLabel }: Props) {
  const [dry, setDry] = useState<{ blob: Blob; name: string } | null>(null);
  const [dryBuf, setDryBuf] = useState<AudioBuffer | null>(null);
  const [current, setCurrent] = useState<Take | null>(null);
  const [previous, setPrevious] = useState<Take | null>(null);
  const [pending, setPending] = useState(false);
  const [maxPeak, setMaxPeak] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const playingRef = useRef<AudioBufferSourceNode | null>(null);
  const lastGoodDry = useRef<{ blob: Blob; name: string } | null>(null);
  const labelRef = useRef(changeLabel);
  const currentRef = useRef<Take | null>(null);
  labelRef.current = changeLabel;
  currentRef.current = current;

  const masterGain = maxPeak > 0 ? Math.min(1, 0.95 / maxPeak) : 1;

  useEffect(() => {
    if (!dry) { setDryBuf(null); return; }
    let live = true;
    dry.blob.arrayBuffer()
      .then(ab => audioCtx().decodeAudioData(ab))
      .then(b => { if (live) setDryBuf(b); })
      .catch(() => { if (live) setDryBuf(null); });
    return () => { live = false; };
  }, [dry]);

  // FR-015a: re-render automatically 300 ms after the last change; a newer change aborts the old request.
  useEffect(() => {
    if (!dry || !listener) return;
    const ctrl = new AbortController();
    setPending(true);
    const label = labelRef.current;
    const timer = setTimeout(async () => {
      try {
        const res = await render(dry.blob, room, listener, ctrl.signal);
        const buffer = await audioCtx().decodeAudioData(await res.wav.arrayBuffer());
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
          const samples = buffer.getChannelData(channel);
          for (let i = 0; i < samples.length; i++) samples[i] *= res.pcm_scale;
        }
        lastGoodDry.current = dry;
        setMaxPeak(p => Math.max(p, res.peak));
        setPrevious(currentRef.current);
        setCurrent({ buffer, peak: res.peak, label, readout: res.readout });
        setNotice(res.trimmed ? 'The clip was longer than 30 s and was trimmed to 30 s.' : null);
        setError(null);
        setPending(false);
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        setPending(false);
        setError((e as Error).message);
        if ((e as { status?: number }).status === 400 && lastGoodDry.current && lastGoodDry.current !== dry) {
          setDry(lastGoodDry.current);
        }
      }
    }, 300);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [dry, room, listener]);

  function pickClip(blob: Blob, name: string) {
    labelRef.current = `clip: ${name}`;
    setDry({ blob, name });
  }

  async function loadTestSignal() {
    try {
      pickClip(await getTestSignal(), 'test signal');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function toggleRecord() {
    if (recording) { recRef.current?.stop(); return; }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError('Microphone access was blocked. Upload a .wav file or use the test signal instead.');
      return;
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    recRef.current = rec;
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      setRecording(false);
      try {
        const b = await audioCtx().decodeAudioData(await new Blob(chunks).arrayBuffer());
        const mono = new Float32Array(b.length);
        for (let ch = 0; ch < b.numberOfChannels; ch++) {
          const d = b.getChannelData(ch);
          for (let i = 0; i < d.length; i++) mono[i] += d[i] / b.numberOfChannels;
        }
        pickClip(encodeWav(mono, b.sampleRate), 'your recording');
      } catch {
        setError('The recording could not be decoded. Try again, or upload a .wav file.');
      }
    };
    rec.start();
    setRecording(true);
    setError(null);
    setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, MAX_REC_MS);
  }

  function play(buf: AudioBuffer | null, gain: number) {
    if (!buf) return;
    const ctx = audioCtx();
    void ctx.resume();
    playingRef.current?.stop();
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = gain;
    src.buffer = buf;
    src.connect(g).connect(ctx.destination);
    src.start();
    playingRef.current = src;
  }

  const duration = Math.max(dryBuf?.duration ?? 0, current?.buffer.duration ?? 0, previous?.buffer.duration ?? 0);

  return (
    <section className="voice" aria-label="Hear the room">
      <header className="voice-head">
        <h2>Hear the room</h2>
        {pending && <span className="voice-pending" role="status">updating…</span>}
      </header>

      <div className="voice-inputs">
        <button className={`btn btn-sm${recording ? ' btn-danger' : ''}`} onClick={toggleRecord}>
          {recording ? 'Stop recording' : 'Record voice'}
        </button>
        <label className="btn btn-sm file-btn">
          Upload .wav
          <input type="file" accept=".wav,audio/wav,audio/x-wav" onChange={e => {
            const f = e.target.files?.[0];
            if (f) pickClip(f, f.name);
            e.target.value = '';
          }} />
        </label>
        <button className="btn btn-sm" onClick={loadTestSignal}>Test signal</button>
      </div>
      {dry && <p className="voice-meta">Dry clip: {dry.name}{dryBuf ? `, ${dryBuf.duration.toFixed(1)} s` : ''}</p>}
      {error && <div className="sp-error">{error}</div>}
      {notice && <div className="voice-notice">{notice}</div>}

      {readout ? (
        <dl className="readout">
          <div><dt>Distance</dt><dd>{readout.distance.toFixed(2)} m{readout.clamped ? ' (clamped to 0.5 m)' : ''}</dd></div>
          <div><dt>SPL</dt><dd>{readout.spl.toFixed(1)} dB</dd></div>
          <div><dt>Direct</dt><dd>{readout.direct_db.toFixed(1)} dB ({(readout.direct_share * 100).toFixed(0)}%)</dd></div>
          <div><dt>Reverberant</dt><dd>{readout.reverberant_db.toFixed(1)} dB ({((1 - readout.direct_share) * 100).toFixed(0)}%)</dd></div>
          <div className="readout-wide"><dt>Field</dt><dd>{readout.inside_rc ? 'Inside r_c: direct sound dominates' : 'Beyond r_c: reverberant sound dominates'}</dd></div>
        </dl>
      ) : (
        <p className="voice-empty">Click the floor of the room to place the listener.</p>
      )}
      {!dry && listener && <p className="voice-empty">Record, upload a .wav, or choose the test signal to hear this point.</p>}

      {dry && (
        <div className="players">
          <div className="player">
            <button className="btn btn-sm" onClick={() => play(dryBuf, 1)} disabled={!dryBuf}>Play dry</button>
            <Waveform buffer={dryBuf} duration={duration} label="Dry waveform" tone="dry" />
          </div>
          <div className="player">
            <button className="btn btn-sm btn-primary" onClick={() => play(current?.buffer ?? null, masterGain)} disabled={!current}>
              Play current
            </button>
            <Waveform buffer={current?.buffer ?? null} duration={duration} gain={masterGain} label="Current wet waveform" />
            {current && <span className="player-label">{current.label} · {current.readout.spl.toFixed(1)} dB at {current.readout.distance.toFixed(1)} m</span>}
          </div>
          <div className="player">
            <button className="btn btn-sm" onClick={() => play(previous?.buffer ?? null, masterGain)} disabled={!previous}>
              Play previous
            </button>
            <Waveform buffer={previous?.buffer ?? null} duration={duration} gain={masterGain} label="Previous wet waveform" tone="prev" />
            {previous ? <span className="player-label">before: {current?.label}</span> : <span className="player-label">Make a change to keep a previous render.</span>}
          </div>
          <button className="btn btn-sm stop-btn" onClick={() => playingRef.current?.stop()}>Stop</button>
        </div>
      )}
    </section>
  );
}
