"""Dry clip input, room impulse response and wet render (research R5–R7, FR-012–FR-016)."""
from __future__ import annotations

import io
import math

import numpy as np
from scipy.io import wavfile
from scipy.signal import fftconvolve, resample_poly

FS = 48_000
MAX_SECONDS = 30.0
RIR_CAP_SECONDS = 6.0
GAIN = math.sqrt(4 * math.pi / 2)   # direct path at r = 1 m, Q = 2 → unit gain
DRY_PEAK = 10 ** (-12 / 20)          # −12 dBFS
SEED = 1234


class AudioFileError(Exception):
    """The uploaded clip cannot be read or is silent (HTTP 400)."""


def read_clip(data: bytes) -> tuple[np.ndarray, bool]:
    """WAV bytes → (mono float32 at 48 kHz peak-normalized to −12 dBFS, trimmed flag)."""
    try:
        sr, x = wavfile.read(io.BytesIO(data))
    except Exception as exc:
        raise AudioFileError("This file is not a readable WAV. Upload a .wav file, record, or use the test signal.") from exc
    if x.dtype == np.uint8:
        x = (x.astype(np.float64) - 128) / 128
    elif np.issubdtype(x.dtype, np.integer):
        x = x.astype(np.float64) / float(np.iinfo(x.dtype).max + 1)
    else:
        x = x.astype(np.float64)
    if x.ndim not in (1, 2):
        raise AudioFileError("The WAV audio data has an unsupported channel layout.")
    if x.shape[0] == 0:
        raise AudioFileError("The WAV file is empty.")
    if int(sr) <= 0:
        raise AudioFileError("The WAV file has an invalid sample rate.")
    if not np.isfinite(x).all():
        raise AudioFileError("The WAV contains invalid audio samples.")

    # Trim in the source sample-rate domain before resampling so long WAVs do
    # not allocate an expanded 48 kHz buffer for audio that will be discarded.
    max_input_frames = int(MAX_SECONDS * int(sr))
    trimmed = x.shape[0] > max_input_frames
    if trimmed:
        x = x[:max_input_frames]
    if x.ndim == 2:
        x = x.mean(axis=1)
    if sr != FS:
        g = math.gcd(FS, int(sr))
        x = resample_poly(x, FS // g, int(sr) // g)
    peak = float(np.max(np.abs(x)))
    if peak < 1e-4:
        raise AudioFileError("The clip is silent. Check the microphone or choose another file.")
    return (x * (DRY_PEAK / peak)).astype(np.float32), trimmed


def rir(r: float, q: float, R: float, t60: float, fs: int = FS) -> np.ndarray:
    """Direct impulse of energy Q/(4πr²) at r/c, then a seeded noise tail with energy 4/R falling 60 dB over T60."""
    r = max(r, 0.5)
    delay = round(r / 343.0 * fs)
    n = min(delay + 1 + int(math.ceil(t60 * fs)), int(RIR_CAP_SECONDS * fs))
    h = np.zeros(n)
    h[delay] = math.sqrt(q / (4 * math.pi * r * r))
    k = n - delay - 1
    if k > 0:
        t = np.arange(k) / fs
        tail = np.random.default_rng(SEED).standard_normal(k) * np.exp(-6.9078 * t / t60)
        h[delay + 1:] = tail * math.sqrt((4.0 / R) / np.sum(tail ** 2))
    return h


def render(dry: np.ndarray, r: float, q: float, R: float, t60: float) -> tuple[np.ndarray, float, float]:
    """Wet = dry ⊛ RIR × G, never normalized. Returns (wet float32, peak, RIR seconds)."""
    h = rir(r, q, R, t60) * GAIN
    wet = fftconvolve(dry.astype(np.float64), h).astype(np.float32)
    return wet, float(np.max(np.abs(wet))), h.size / FS


def test_signal() -> np.ndarray:
    """Three 2 ms clicks then two 200 ms 1 kHz Hann bursts, about 0.8 s apart, 4 s total."""
    x = np.zeros(int(4.0 * FS))
    for t0 in (0.2, 1.0, 1.8):
        i = int(t0 * FS)
        x[i:i + int(0.002 * FS)] = 1.0
    m = int(0.2 * FS)
    burst = np.sin(2 * np.pi * 1000 * np.arange(m) / FS) * np.hanning(m)
    for t0 in (2.6, 3.4):
        i = int(t0 * FS)
        x[i:i + m] = burst
    return (x * DRY_PEAK).astype(np.float32)


def to_wav_bytes(x: np.ndarray, fs: int = FS) -> bytes:
    buf = io.BytesIO()
    wavfile.write(buf, fs, x.astype(np.float32))
    return buf.getvalue()


def to_pcm16_wav_bytes(x: np.ndarray, fs: int = FS) -> tuple[bytes, float]:
    """Encode mono audio as normalized PCM16 WAV and return its restoration scale."""
    samples = np.asarray(x, dtype=np.float64)
    peak = float(np.max(np.abs(samples))) if samples.size else 0.0
    scale = peak if peak > 0.0 else 1.0
    pcm16 = np.rint(np.clip(samples / scale, -1.0, 1.0) * 32767.0).astype(np.int16)
    buf = io.BytesIO()
    wavfile.write(buf, fs, pcm16)
    return buf.getvalue(), scale
