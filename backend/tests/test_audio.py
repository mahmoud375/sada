"""Audio tests (T027): clip reading, RIR energy split, loudness, speed, repeatability."""
import io
import math
import time

import numpy as np
import pytest
from scipy.io import wavfile

import sada.audio as audio
from sada.audio import FS, GAIN, AudioFileError, read_clip, render, rir, to_pcm16_wav_bytes
from sada.audio import test_signal as make_test_signal


def _wav(x: np.ndarray, sr: int) -> bytes:
    buf = io.BytesIO()
    wavfile.write(buf, sr, x)
    return buf.getvalue()


def test_stereo_44k1_to_mono_48k():
    t = np.arange(44100) / 44100
    s = (0.5 * np.sin(2 * np.pi * 440 * t) * 32767).astype(np.int16)
    x, trimmed = read_clip(_wav(np.stack([s, s], axis=1), 44100))
    assert x.ndim == 1 and abs(x.size - FS) <= 1 and not trimmed
    assert np.max(np.abs(x)) == pytest.approx(10 ** (-12 / 20), rel=1e-5)


def test_long_clip_trimmed_to_30s():
    x, trimmed = read_clip(_wav((np.random.default_rng(0).standard_normal(40 * FS) * 0.1).astype(np.float32), FS))
    assert trimmed and x.size == 30 * FS


def test_long_clip_is_trimmed_before_resampling(monkeypatch):
    sr = 44_100
    samples = (np.random.default_rng(1).standard_normal(40 * sr) * 0.1).astype(np.float32)
    original_resample = audio.resample_poly
    observed = {}

    def record_resample(x, up, down):
        observed["input_frames"] = x.size
        observed["ratio"] = (up, down)
        return original_resample(x, up, down)

    monkeypatch.setattr(audio, "resample_poly", record_resample)
    x, trimmed = read_clip(_wav(samples, sr))

    assert trimmed
    assert observed["input_frames"] == 30 * sr
    assert observed["ratio"] == (160, 147)
    assert x.size == 30 * FS


@pytest.mark.parametrize("sample", [np.nan, np.inf, -np.inf])
def test_non_finite_wav_samples_are_rejected(sample):
    samples = np.array([0.1, sample, -0.1], dtype=np.float32)
    with pytest.raises(AudioFileError, match="invalid audio samples"):
        read_clip(_wav(samples, FS))


def test_invalid_sample_rate_is_rejected(monkeypatch):
    monkeypatch.setattr(audio.wavfile, "read", lambda _buffer: (0, np.ones(8, dtype=np.float32)))
    with pytest.raises(AudioFileError, match="invalid sample rate"):
        read_clip(b"mocked WAV")


def test_silent_and_non_wav_raise():
    with pytest.raises(AudioFileError):
        read_clip(_wav(np.zeros(FS, dtype=np.int16), FS))
    with pytest.raises(AudioFileError):
        read_clip(b"OggS not a wav")


def test_rir_energy_split():
    r, q, R, T = 3.0, 2.0, 50.0, 0.8
    h = rir(r, q, R, T)
    d = round(r / 343 * FS)
    assert h[d] ** 2 == pytest.approx(q / (4 * math.pi * r * r), rel=1e-12)
    assert abs(np.sum(h[d + 1:] ** 2) - 4 / R) / (4 / R) < 1e-9
    assert np.all(h[:d] == 0)


def test_rir_tail_drops_60db_over_t60():
    T = 0.8
    h = rir(2.0, 2.0, 50.0, T)
    d = round(2.0 / 343 * FS)
    tail = h[d + 1:] ** 2
    win = int(0.05 * FS)
    e0 = np.mean(tail[:win])
    k = int(T * FS)
    e1 = np.mean(tail[k - win // 2:k + win // 2])
    assert 10 * np.log10(e1 / e0) == pytest.approx(-60, abs=3)


def test_loudness_matches_spl_difference():
    """SC-005: with white noise, wet level difference 1 m vs 9 m is within 1 dB of the SPL difference."""
    q, R, T = 2.0, 20.0, 1.5
    dry = (np.random.default_rng(7).standard_normal(3 * FS) * 0.1).astype(np.float32)
    lvl = {}
    for r in (1.0, 9.0):
        wet, _, _ = render(dry, r, q, R, T)
        lvl[r] = 10 * np.log10(np.mean(wet.astype(np.float64) ** 2))
    spl_diff = 10 * np.log10((q / (4 * math.pi) + 4 / R) / (q / (4 * math.pi * 81) + 4 / R))
    assert (lvl[1.0] - lvl[9.0]) == pytest.approx(spl_diff, abs=1.0)


def test_direct_unit_gain_at_1m():
    h = rir(1.0, 2.0, 50.0, 0.5) * GAIN
    assert h[round(1 / 343 * FS)] == pytest.approx(1.0)


def test_five_second_render_under_1s():
    dry = np.random.default_rng(1).standard_normal(5 * FS).astype(np.float32) * 0.1
    t0 = time.perf_counter()
    render(dry, 5.0, 2.0, 20.0, 2.0)
    assert time.perf_counter() - t0 < 1.0


def test_render_repeatable():
    dry = make_test_signal()
    a, pa, _ = render(dry, 4.0, 2.0, 20.0, 1.2)
    b, pb, _ = render(dry, 4.0, 2.0, 20.0, 1.2)
    assert np.array_equal(a, b) and pa == pb


def test_test_signal_shape():
    x = make_test_signal()
    assert x.size == 4 * FS and np.max(np.abs(x)) > 0


def test_pcm16_wav_round_trip_uses_scale_without_clipping():
    source = np.linspace(-0.42, 0.42, 1000, dtype=np.float32)
    data, scale = to_pcm16_wav_bytes(source)
    sr, encoded = wavfile.read(io.BytesIO(data))
    restored = encoded.astype(np.float64) / 32767.0 * scale
    assert sr == FS and encoded.dtype == np.int16
    assert scale == pytest.approx(float(np.max(np.abs(source))))
    assert np.max(np.abs(restored - source)) <= scale / 32767.0


def test_pcm16_wav_max_clip_and_reverb_tail_stay_under_vercel_limit():
    maximum = np.zeros(36 * FS, dtype=np.float32)
    maximum[0] = 1.0
    data, scale = to_pcm16_wav_bytes(maximum)
    assert scale == 1.0
    assert len(data) == 44 + 36 * FS * 2
    assert len(data) < 4_500_000
