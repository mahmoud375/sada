# Implementation Plan: Sada (صدى) — Room Acoustics & Reverberation Simulator

**Branch**: `001-room-acoustics-simulator` | **Date**: 2026-11-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-room-acoustics-simulator/spec.md`

## Summary

Sada is a local web app for an Architectural Acoustics course.
- **What the user does:** a 12-question multiple-choice wizard builds a rectangular room. The user then sees its Sabine metrics, a sound-pressure-level (SPL) heatmap and analysis charts, and hears a dry voice clip as it would sound at any listener point.
- **Backend:** a stateless Python service (FastAPI + NumPy/SciPy). It owns every formula, the option catalog, automatic placement of doors and windows, the seat count, the room impulse response (RIR) and the FFT convolution.
- **Frontend:** React + TypeScript + Vite. It only collects answers, draws the room, records and plays audio, and renders charts.
- **Running:** one shell script starts both. There is no database, and nothing persists.
- **Verification mode:** compares the lecture's printed values, the golden values and Sada's computed values. Golden pytest tests lock A = 55.43 m² and T60 = 0.26 s (Lecture 6 Ex. 1), and 86.2 / 91.7 dB (Problem 3).

## Technical Context

**Language/Version**: Python 3.12+ (backend; 3.14 is available locally); TypeScript 5 / Node 20+ (frontend; Node 22 is available locally)

**Primary Dependencies**: Backend: FastAPI, Uvicorn, NumPy, SciPy, python-multipart. Frontend: React 18, Vite, Recharts (line and bar charts only). The heatmap and waveforms are drawn on plain `<canvas>`, and the room on SVG.

**Storage**: N/A. One read-only JSON option catalog ships with the backend (`backend/sada/catalog.json`). No database, and no server-side session state: every request carries the full room.

**Testing**: pytest (with FastAPI's TestClient) for all physics, catalog, audio and API behavior, including the golden values (FR-030a). Frontend: `tsc --noEmit` plus `vite build` as the gate, and manual quickstart scenarios for the UI flows.

**Target Platform**: The student's laptop (Linux, macOS or Windows), in a current Chromium or Firefox. Microphone access works because localhost counts as a secure context.

**Project Type**: Web application: a separate `backend/` (API) and `frontend/` (single-page app).

**Performance Goals**:
- Analysis (metrics plus a heatmap of at least 2,500 points) returns in under 200 ms, so updates stay under 1 s (SC-002).
- A wet render of a 5 s clip returns in under 1 s on the server, so it is ready in under 3 s (SC-003).

**Constraints**:
- All physics and DSP run in the backend.
- Wet loudness uses one fixed gain reference, never normalized per render (FR-016).
- Wet audio re-renders automatically 300 ms after the last change, and the previous render is kept (FR-015a/b).
- English, left-to-right UI (FR-030b).
- All UI work uses the frontend-design skill.

**Scale/Scope**: One user, one room at a time, on localhost. About 5 screens (wizard, workspace, voice, analysis, verification), 7 API endpoints, a catalog of about 50 options, and audio clips up to 30 s at 48 kHz mono.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so there are no ratified principles to check against. **Gate: PASS (no gates defined).** The plan follows the spec's own constraints instead: backend-only physics, golden tests for the lecture values, no auth and no database.

*Re-check after Phase 1*: still PASS. The design adds no persistence or auth, and no services beyond the two the spec requires.

## Project Structure

### Documentation (this feature)

```text
specs/001-room-acoustics-simulator/
├── plan.md              # This file
├── research.md          # Phase 0: decisions and rationale
├── data-model.md        # Phase 1: entities, catalog schema, validation
├── quickstart.md        # Phase 1: run and validation guide
├── contracts/
│   └── api.md           # Phase 1: HTTP API contract
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
run.sh                      # one command: installs deps if missing, starts backend :8000 + frontend :5173

backend/
├── pyproject.toml          # uv-managed; fastapi, uvicorn, numpy, scipy, python-multipart; dev: pytest, httpx
├── sada/
│   ├── catalog.json        # option catalog (FR-002, FR-004): α, sizes, %, seat values, bands, L_W, Q, defaults
│   ├── models.py           # pydantic request/response models (mirrors data-model.md)
│   ├── catalog.py          # load catalog; answers + overrides -> RoomSpec (openings placement, seats)
│   ├── physics.py          # pure formulas: areas, A, ᾱ, T60, τ, R, r_c, SPL, grid, curves, verdict, breakdown
│   ├── audio.py            # read/clean WAV, RIR, fftconvolve render, test signal
│   ├── verification.py     # Lecture 6 Ex. 1 + Problem 3 presets, printed/golden/computed rows
│   └── main.py             # FastAPI app and routes
└── tests/
    ├── test_physics.py     # formulas + golden values (FR-030a)
    ├── test_catalog.py     # answers -> RoomSpec, seats, door gap, curtains, placement
    ├── test_audio.py       # RIR energy split, decay rate, loudness difference (SC-005), timing (SC-003)
    └── test_api.py         # endpoints, validation errors, verification rows all pass

frontend/
├── package.json
├── vite.config.ts          # dev proxy /api -> :8000
├── index.html
└── src/
    ├── main.tsx, App.tsx   # screen switch: wizard | workspace | verification
    ├── api.ts, types.ts    # fetch wrappers; types mirroring contracts/api.md
    ├── wav.ts              # encode recorded Float32 PCM to WAV (container only, no DSP)
    ├── wizard/Wizard.tsx   # 12 MCQ steps + summary, rendered from /api/catalog
    ├── workspace/          # Workspace, RoomView (SVG + drag), Heatmap (canvas), TopBar, SidePanel
    ├── voice/              # VoicePanel (record/upload/test, Current vs Previous), Waveform (canvas)
    ├── analysis/           # GrowthDecay, AbsorptionBreakdown, FieldVsDistance (Recharts)
    ├── verify/Verification.tsx
    └── styles.css          # design tokens per frontend-design skill
```

**Structure Decision**: This is a web application with two top-level projects, as the spec requires (separate frontend and backend). The backend is one flat Python package of six modules, with no service or repository layers, because there is no state or database. The frontend is grouped by screen.

## Complexity Tracking

No constitution violations to justify.
