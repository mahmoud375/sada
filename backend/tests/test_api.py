"""API integration tests (T013, T028, T042)."""
import io
import json

import numpy as np
import pytest
from fastapi.testclient import TestClient
from scipy.io import wavfile

from sada.main import app

client = TestClient(app)

DEFAULT_ANSWERS = {
    "room_type": "lecture", "size": "standard_classroom", "floor": "ceramic_tiles",
    "ceiling": "painted_concrete", "walls": "painted_plaster", "curtains": "none",
    "doors": "one_wooden", "door_gap": "none", "windows": "several_windows",
    "seating": "plastic_wooden_chairs", "occupancy": "half", "speaker": "unamplified_voice",
    "source_position": "standing",
}


def _default_room():
    r = client.post("/api/rooms/from-answers", json={"answers": DEFAULT_ANSWERS})
    assert r.status_code == 200
    return r.json()


def _wav(x: np.ndarray, sr: int = 48000) -> bytes:
    buf = io.BytesIO()
    wavfile.write(buf, sr, x)
    return buf.getvalue()


# ── catalog / rooms / analyze (US1) ──────────────────────────────────────────

def test_catalog_endpoint_fr002_questions():
    r = client.get("/api/catalog")
    assert r.status_code == 200
    assert [q["id"] for q in r.json()["questions"]][6:8] == ["doors", "door_gap"]
    assert len(r.json()["questions"]) == 13  # 12 numbered questions; #7 is 7a doors + 7b door gap


def test_from_answers_returns_room_spec():
    body = _default_room()
    assert (body["length"], body["width"], body["height"]) == (10, 8, 3.2)


def test_from_answers_unknown_option_422():
    r = client.post("/api/rooms/from-answers", json={"answers": {**DEFAULT_ANSWERS, "room_type": "nope"}})
    assert r.status_code == 422


def test_analyze_returns_verdict():
    r = client.post("/api/analyze", json={"room": _default_room()})
    assert r.status_code == 200
    assert r.json()["verdict"]["key"] == "muddy"
    assert r.json()["solution"]


def test_analyze_over_absorbed_422():
    room = {
        "name": "Over-absorbed", "room_type": "test", "t60_band": [0.4, 0.6],
        "length": 4.0, "width": 4.0, "height": 3.0,
        "walls": {"label": "Perfect", "alpha": 1.0}, "ceiling": {"label": "Perfect", "alpha": 1.0},
        "floor": {"label": "Perfect", "alpha": 1.0}, "openings": [],
        "seating": {"label": "None", "seats": 0, "empty_alpha": 0.0},
        "occupants": 0, "lw": 90.0, "q": 2.0, "source": {"x": 2.0, "y": 2.0},
    }
    r = client.post("/api/analyze", json={"room": room})
    assert r.status_code == 422 and "ᾱ" in r.json()["detail"]


def test_analyze_source_outside_room_422():
    room = _default_room()
    room["source"] = {"x": room["length"] + 10.0, "y": room["width"] / 2}
    assert client.post("/api/analyze", json={"room": room}).status_code == 422


def test_analyze_overlapping_openings_422():
    room = _default_room()
    w = [o for o in room["openings"] if o["wall"] == "S"]
    w[1]["offset"] = w[0]["offset"]
    r = client.post("/api/analyze", json={"room": room})
    assert r.status_code == 422 and "overlap" in r.json()["detail"]


def test_analyze_listener_readout_inside_and_beyond_rc():
    room = _default_room()
    s = room["source"]
    near = client.post("/api/analyze", json={"room": room, "listener": {"x": s["x"] + 0.6, "y": s["y"]}}).json()
    far = client.post("/api/analyze", json={"room": room, "listener": {"x": room["length"], "y": room["width"]}}).json()
    assert near["listener"]["inside_rc"] is True
    assert far["listener"]["inside_rc"] is False
    assert any(st["id"] == "listener" for st in near["solution"])


def test_analyze_listener_outside_422():
    room = _default_room()
    assert client.post("/api/analyze", json={"room": room, "listener": {"x": -1, "y": 1}}).status_code == 422


# ── render / test signal (US3) ───────────────────────────────────────────────

def test_test_signal_is_about_4s():
    r = client.get("/api/test-signal")
    assert r.status_code == 200 and r.headers["content-type"] == "audio/wav"
    sr, x = wavfile.read(io.BytesIO(r.content))
    assert sr == 48000 and abs(len(x) / sr - 4.0) < 0.2


def test_frontend_serves_spa_fallback_for_browser_navigation():
    from pathlib import Path

    frontend_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
    if not frontend_dist.is_dir():
        import pytest
        pytest.skip("Build the frontend to exercise deployment routing")
    r = client.get("/deep/link", headers={"Accept": "text/html"})
    assert r.status_code == 200 and 'id="root"' in r.text


@pytest.mark.parametrize("method", ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE", "CONNECT"])
@pytest.mark.parametrize("path", ["/api", "/api/not-a-real-route", "/api/nested/not-a-real-route"])
def test_unknown_api_path_returns_json_404_for_browser_navigation(method, path):
    r = client.request(method, path, headers={"Accept": "text/html"})
    assert r.status_code == 404
    assert r.headers["content-type"].startswith("application/json")
    if method != "HEAD":
        assert r.json() == {"detail": "Not Found"}


def test_known_api_path_with_wrong_method_remains_json_405():
    r = client.post("/api/health", headers={"Accept": "text/html"})
    assert r.status_code == 405
    assert r.headers["content-type"].startswith("application/json")
    assert r.json() == {"detail": "Method Not Allowed"}


def test_render_returns_wav_and_headers():
    clip = client.get("/api/test-signal").content
    req = {"room": _default_room(), "listener": {"x": 6.0, "y": 4.0}}
    r = client.post("/api/render", files={"clip": ("clip.wav", clip, "audio/wav")}, data={"request": json.dumps(req)})
    assert r.status_code == 200 and r.headers["content-type"] == "audio/wav"
    for h in ("X-Sada-Peak", "X-Sada-Rir-Seconds", "X-Sada-Trimmed", "X-Sada-Readout"):
        assert h.lower() in {k.lower() for k in r.headers}
    assert "x-sada-pcm-scale" in {k.lower() for k in r.headers}
    assert float(r.headers["X-Sada-Peak"]) > 0
    assert r.headers["X-Sada-Trimmed"] == "false"
    assert json.loads(r.headers["X-Sada-Readout"])["distance"] > 0
    _, samples = wavfile.read(io.BytesIO(r.content))
    assert samples.dtype == np.int16


def test_render_non_wav_400():
    req = {"room": _default_room(), "listener": {"x": 6.0, "y": 4.0}}
    r = client.post("/api/render", files={"clip": ("x.wav", b"not a wav", "audio/wav")}, data={"request": json.dumps(req)})
    assert r.status_code == 400


def test_maximum_recording_renders_within_vercel_response_limit():
    dry = np.zeros(30 * 48000, dtype=np.int16)
    dry[0] = 30000
    clip = _wav(dry)
    req = {"room": _default_room(), "listener": {"x": 6.0, "y": 4.0}}
    r = client.post("/api/render", files={"clip": ("clip.wav", clip, "audio/wav")}, data={"request": json.dumps(req)})
    assert r.status_code == 200
    assert len(r.content) < 4_500_000
    assert r.headers["X-Sada-Trimmed"] == "false"
    sr, wet = wavfile.read(io.BytesIO(r.content))
    assert sr == 48000 and wet.dtype == np.int16
    assert len(wet) > 30 * sr


def test_render_silent_400():
    req = {"room": _default_room(), "listener": {"x": 6.0, "y": 4.0}}
    clip = _wav(np.zeros(48000, dtype=np.float32))
    r = client.post("/api/render", files={"clip": ("s.wav", clip, "audio/wav")}, data={"request": json.dumps(req)})
    assert r.status_code == 400


@pytest.mark.parametrize("sample", [float("nan"), float("inf"), float("-inf")])
def test_render_non_finite_audio_returns_400(sample):
    req = {"room": _default_room(), "listener": {"x": 6.0, "y": 4.0}}
    clip = _wav(np.array([0.1, sample, -0.1], dtype=np.float32))
    r = client.post(
        "/api/render",
        files={"clip": ("invalid.wav", clip, "audio/wav")},
        data={"request": json.dumps(req)},
    )
    assert r.status_code == 400
    assert r.json()["detail"] == "The WAV contains invalid audio samples."


# ── verification (US5) ───────────────────────────────────────────────────────

def test_verification_presets():
    r = client.get("/api/verification")
    assert r.status_code == 200
    by_id = {p["id"]: p for p in r.json()}
    assert set(by_id) == {"lecture6_ex1", "problem3"}
    for p in by_id.values():
        assert all(row["pass"] is True for row in p["rows"]), p["id"]
    ex1 = by_id["lecture6_ex1"]
    rows = {row["quantity"]: row for row in ex1["rows"]}
    assert rows["Total absorption A"]["printed"] == 32.70
    assert round(rows["Total absorption A"]["computed"], 2) == 55.43
    assert rows["T60"]["printed"] == 0.82 and "0.44" in rows["T60"]["note"]
    assert round(rows["T60"]["computed"], 2) == 0.26
    assert "0.44 s" in ex1["note"] and ex1["room"] is not None
    assert by_id["problem3"]["room"] is None


def test_lecture6_solution_reproduces_lecture_expression():
    ex1 = next(p for p in client.get("/api/verification").json() if p["id"] == "lecture6_ex1")
    a_step = next(s for s in ex1["solution"] if s["id"] == "absorption")["latex"]
    for term in ("2(8 \\times 2.8) + 2(4 \\times 2.8) - 2.2(0.6) - (0.015)(0.6) - 1(0.5)",
                 "\\times 0.05", "(2.2)(0.6)(0.17)", "(0.015)(0.6)(1)", "1(0.5)(0.18)",
                 "(4)(8)(0.81)", "55.43"):
        assert term in a_step, term
    t_step = next(s for s in ex1["solution"] if s["id"] == "t60")["latex"]
    assert "0.161 \\times 8 \\times 4 \\times 2.8" in t_step and "0.26" in t_step


# ── Problem 3 mode ───────────────────────────────────────────────────────────

def test_field_problem3_mode():
    for r, want in ((12.0, 86.2), (3.0, 91.7)):
        body = client.post("/api/field", json={"lw": 108, "q": 2, "R": 725, "r": r}).json()
        assert round(body["point"]["total"], 1) == want
        assert "11.24" in body["solution"][0]["eq"]
        assert len(body["curve"]) == 200


def test_field_rejects_bad_R():
    assert client.post("/api/field", json={"lw": 108, "q": 2, "R": 0, "r": 3}).status_code == 422
