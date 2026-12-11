# Phase 0 Research: Sada

There were no NEEDS CLARIFICATION items left in the Technical Context. Each section below records a design decision, why it was chosen, and what was rejected.

## R1. Stateless API: every request carries the full room

- **Decision**: The backend keeps no session. The frontend holds the resolved `RoomSpec` (see data-model.md) and sends it, with the source and listener, on every analyze or render call. The dry clip is uploaded with each render.
- **Rationale**: The spec rules out a database and needs nothing to persist (FR-031). A `RoomSpec` is under 2 KB, and a 5 s clip at 48 kHz is about 0.5 MB over localhost, which is negligible. Being stateless also gives stale-render safety for free (R8) and makes every endpoint testable in isolation.
- **Alternatives considered**: Keeping the session in server memory with clip ids saves re-uploads, but adds lifecycle, cleanup and concurrency code for no user-visible gain.

## R2. Wizard answers → RoomSpec happens in the backend

- **Decision**: `POST /api/rooms/from-answers` turns the 12 answers plus slider overrides into a `RoomSpec`. It looks up each option in the catalog, places doors and windows automatically, and counts seats and occupants. After that the frontend only edits positions (dragging) and calls the endpoint again when an answer or slider changes.
- **Rationale**: Placement and seat count are domain rules from FR-004c/d, and the spec puts all physics in the backend. The verification presets produce a `RoomSpec` directly, so the analyze and render code has a single input shape.
- **Alternatives considered**: Resolving answers in the frontend from the catalog would duplicate the rules in TypeScript. Sending raw answers to every endpoint would make preset rooms, which are not built from answers, a special case everywhere.

## R3. Option catalog as one JSON file

- **Decision**: `backend/sada/catalog.json` holds every question, option, value and default, the target T60 bands, the area per seat, the empty-seat absorption, door size, window %, L_W and Q. The schema is in data-model.md. `GET /api/catalog` serves it to the wizard, which renders questions generically.
- **Rationale**: FR-004 asks for one editable catalog. JSON needs no extra dependency, and a single file makes correcting a value a one-line edit.
- **Alternatives considered**: YAML needs a parser dependency. Python constants are not "data" and can't be edited without touching code.

## R4. Automatic placement of doors and windows (FR-004c)

- **Decision**: Coordinates are x along the length L and y along the width W, with walls `S` (y = 0), `N` (y = W), `W` (x = 0) and `E` (x = L). The source starts 1.5 m from the middle of wall `W`.
  - **Doors** go on wall `E` (the short wall opposite the source), centred and spaced evenly.
  - **Windows** are split evenly across walls `S` and `N`. Window height is 1.5 m (capped at H − 0.5 m). The window count per wall depends on the option: 2 for "few", 3 for "several", and one continuous strip for "glass walls". Total width per wall = area per wall ÷ height.
  - If the strip would be wider than 90% of the wall, the window height grows until it fits.
- **Rationale**: Placement affects only the drawing; the areas come from the %. The layout is deterministic and easy to test, and dragging (FR-007) can override it.
- **Alternatives considered**: Asking the user where to place openings contradicts the MCQ-only wizard. Random placement would not be reproducible.

## R5. Room impulse response and wet render

- **Decision**: The sample rate is 48 kHz. The RIR is built as follows:
  - Its length is the direct-sound delay plus T60, capped at 6 s.
  - The direct impulse sits at sample round(r/c · fs) with amplitude √(Q/(4πr²)).
  - The tail is Gaussian white noise from a fixed seed, multiplied by e^(−6.9078·t/T60) (so it falls 60 dB over T60). It starts one sample after the direct impulse and is scaled so that Σ tail² = 4/R exactly.
  - Wet = `scipy.signal.fftconvolve(dry, h)`.
- **Rationale**: This follows FR-014 and the RIR assumption in the spec. A scratch prototype checked it: with white-noise input, the wet level tracked 10·log10(Q/(4πr²) + 4/R) within 0.2 dB at r = 1, 3 and 9 m (SC-005 needs ±1 dB). A 5 s render took 20–40 ms (SC-003 needs under 3 s). The fixed seed makes renders reproducible and comparable, and keeps tests deterministic.
- **Alternatives considered**: Image-source or ray tracing are out of scope. A random seed per render would make Previous and Current differ in texture as well as in physics. A time-domain convolution would be too slow.

## R6. Fixed loudness reference and the shared anti-clipping gain (FR-016)

- **Decision**:
  - **Dry clip:** each one is peak-normalized once, on upload, to −12 dBFS. This is a per-clip input calibration, not a per-render one.
  - **Render gain:** every RIR is multiplied by one constant G = √(4π/2), so the direct path at r = 1 m with Q = 2 has unit gain.
  - **Output:** float32 WAV, never clipped or normalized on the server. The response reports the render's peak.
  - **Clipping:** the frontend keeps one session master gain, min(1, 0.95 / the largest peak seen so far), and applies it equally to Previous and Current.
  - **L_W** does not change audio loudness; it only shifts the dB numbers shown.
- **Rationale**: Loudness differences between points then follow the physics exactly. Clipping is handled by a single shared gain, as the edge case requires. Leaving L_W out of playback keeps a 108 dB PA preset from blasting the laptop speakers.
- **Alternatives considered**: Normalizing each render would destroy the near/far difference, which the spec forbids. Server-side limiting can't share one gain across renders without server state.

## R7. Audio input path

- **Decision**:
  - **Recording:** MediaRecorder output is decoded in the browser with `AudioContext.decodeAudioData` and re-wrapped as 16-bit PCM WAV (`frontend/src/wav.ts`, container only) before upload.
  - **Uploads:** sent unchanged.
  - **Backend checks** (in `audio.py`): reads with `scipy.io.wavfile`, rejects files it can't read and silent files (peak < 1e-4); mixes to mono by averaging channels; resamples to 48 kHz with `resample_poly`; trims to 30 s and flags it in the response.
  - **Test signal:** generated by the backend: three 2 ms clicks and two 200 ms 1 kHz tone bursts with Hann edges, spaced about 0.8 s apart, about 4 s long.
- **Rationale**: Browsers record WebM/Opus, which `scipy` can't read. Decoding in the browser avoids an ffmpeg dependency, and all real DSP (mono mix, resampling, convolution) stays in the backend.
- **Alternatives considered**: ffmpeg or pydub on the server is a heavy system dependency. Sending raw Float32 from the browser would need a second upload path for .wav files.

## R8. Automatic re-render, stale results, and Previous vs Current (FR-015a/b)

- **Decision**: The frontend debounces changes to the room, source, listener or clip by 300 ms, then calls `/api/render` with an `AbortController`. A new request aborts the one in flight. When a response arrives, Current moves to Previous, labelled with the change that caused it (from the edit that triggered the render), and the new render becomes Current. While a render is pending, Current stays playable and shows "updating…".
- **Rationale**: This meets the spec with about 30 lines of frontend state. Because the backend is stateless, aborting needs nothing on the server.
- **Alternatives considered**: Request ids checked on the server add server state. A render button was rejected in Clarifications.

## R9. Heatmap grid and curves

- **Decision**:
  - **Heatmap:** grid spacing Δ = √(L·W / 2500), giving nx = ⌈L/Δ⌉ and ny = ⌈W/Δ⌉ (at least 2,500 cell centres). It is computed with NumPy broadcasting, with r clamped to at least 0.5 m, and returned as a flat row-major list of dB values rounded to 0.1 dB.
  - **Field vs distance:** 200 log-spaced points from 0.5 m to the farthest distance from the source.
  - **Growth & decay:** 400 points: growth from 0 to 5τ, then decay over 1.2·T60. Intensity is in W/m², and level in dB relative to steady state.
- **Rationale**: Even the auditorium (35 × 25 m) needs only about 2,500 points, which takes well under 10 ms. The payload is about 20 KB of JSON, small enough to send as plain JSON on every source drag.
- **Alternatives considered**: Computing the heatmap in the browser would break the backend-only physics rule. A binary payload is unnecessary at this size.

## R10. Verdict and treat-first rules

- **Decision**:
  - **Verdict:** `ideal` if T_lo ≤ T60 ≤ T_hi; `dry` if T60 < T_lo; `live` if T_hi < T60 ≤ T_hi + 0.4; `muddy` if T60 > T_hi + 0.4. Labels and colors come from the catalog.
  - **Treat first:** the room surface element (walls, ceiling, floor, doors or windows) with the largest S·(1 − α). Seats and occupants are not surfaces you can treat, so they are excluded.
  - **Invalid rooms:** if ᾱ ≥ 1, the response is HTTP 422 with a message naming the largest contributors.
- **Rationale**: These are the rules of FR-009 and FR-019 written out exactly, so the tests can be exact too.

## R11. Charts and drawing in the frontend

- **Decision**: Recharts draws the line and bar charts (growth & decay, breakdown, field vs distance). The heatmap and waveforms use raw `<canvas>`, and the room plan uses SVG with pointer-event drag. There is no state library: the app uses `useReducer` in `App.tsx`. Visual design follows the frontend-design skill, which is invoked at the start of the UI tasks.
- **Rationale**: Recharts saves writing axes, ticks and tooltips by hand for four charts, and it is the only UI dependency. A canvas suits thousands of heatmap cells and 240k-sample waveforms, which would be too heavy as SVG nodes.
- **Alternatives considered**: D3 is more code for the same charts. Plotly is a large bundle with a generic look. Redux or Zustand would be overkill for one screen's state.

## R12. One-command run

- **Decision**: `./run.sh` does the following:
  - Installs dependencies if they are missing (`uv sync` in `backend/`, `npm install` in `frontend/`).
  - Starts `uv run uvicorn sada.main:app --port 8000` and `npm run dev` (Vite on :5173, proxying `/api`).
  - Stops both on Ctrl-C (`trap`), and prints the URL to open.
- **Rationale**: This is the simplest way to satisfy "runs locally with one command" while keeping Vite's hot reload during development.
- **Alternatives considered**: Docker Compose is a heavy prerequisite for a student laptop. Serving the built frontend from FastAPI would need a build step on every UI change.

## R13. Testing strategy

- **Decision**: pytest covers all logic:
  - **Golden tests:** Lecture 6 Ex. 1: V 89.6, net wall area 65.371, A 55.43, T60 0.26. Problem 3: 86.2 / 91.7 dB.
  - **Formulas:** τ·c·A = 4V; the decay reaches −60 dB at T60; r_c is where the direct and reverberant parts are equal.
  - **Catalog:** the default room gives 53 seats, 26 occupants and T60 ≈ 2.06 s; the door gap is 0.0135 m² per door.
  - **Audio:** the RIR energy split is exact; the loudness difference between two points is within 1 dB (SC-005); a 5 s render takes under 1 s.
  - **API:** each endpoint's happy path and its 422 errors.

  For the frontend, `tsc --noEmit` and `vite build` must pass, and UI behavior is checked by the quickstart scenarios.
- **Rationale**: The professor grades the physics, and all of it is in the backend. The frontend has almost no logic of its own, so a browser-automation suite would cost more than it catches.
- **Alternatives considered**: Playwright end-to-end tests add a large dependency and flaky audio and microphone handling.
