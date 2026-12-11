---

description: "Task list for Sada (صدى) — Room Acoustics & Reverberation Simulator"
---

# Tasks: Sada (صدى) — Room Acoustics & Reverberation Simulator

**Input**: Design documents from `specs/001-room-acoustics-simulator/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: The spec requires them. FR-030a asks for automated golden-value tests, and plan.md / research R13 define backend pytest suites. Within each story, write the backend tests first and confirm they fail before implementing. The frontend gate is `tsc --noEmit` + `vite build` plus the quickstart scenarios; there is no frontend unit-test suite.

**Organization**: Tasks are grouped by user story, so each story can be built, tested and demoed on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: The user story the task belongs to (US1–US5)
- Paths follow plan.md: `backend/sada/`, `backend/tests/`, `frontend/src/`, `run.sh`
- `data-model.md Entity.field` citations point to the field's canonical constraints; tasks do not restate them

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project skeleton and tooling

- [X] T001 Create the directory layout from plan.md: `backend/sada/`, `backend/tests/`, `frontend/src/{wizard,workspace,voice,analysis,verify}/`
- [X] T002 Create `backend/pyproject.toml` (uv-managed, Python ≥ 3.12). Runtime deps: fastapi, uvicorn, numpy, scipy, python-multipart. Dev deps: pytest, httpx. Add a `[tool.pytest.ini_options]` section with `testpaths = ["tests"]`. Add an empty `backend/sada/__init__.py`
- [X] T003 [P] Scaffold the frontend:
  - `frontend/package.json` with deps react@18, react-dom@18, recharts, and dev deps vite, @vitejs/plugin-react, typescript, @types/react, @types/react-dom
  - `frontend/tsconfig.json` (strict)
  - `frontend/vite.config.ts`, with the dev server on :5173 proxying `/api` to `http://localhost:8000`
  - `frontend/index.html`
  - `frontend/src/main.tsx`
- [X] T004 [P] Write `run.sh` (executable) per research R12:
  - Run `uv sync` in `backend/` and `npm install` in `frontend/` when needed.
  - Start `uv run uvicorn sada.main:app --port 8000` and poll `/api/health`.
  - Start `npm run dev`.
  - Print `Open http://localhost:5173`.
  - Kill both on Ctrl-C with `trap`.
- [X] T005 [P] Create a root `.gitignore` covering `backend/.venv/`, `__pycache__/`, `.pytest_cache/`, `frontend/node_modules/` and `frontend/dist/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared models, core formulas, the app shell and the design system. Every story depends on these.

**⚠️ CRITICAL**: No user-story work can begin until this phase is complete

- [X] T006 Define pydantic models in `backend/sada/models.py` for every shape in data-model.md, with their validation encoded:
  - Shapes: Surface, Opening, Point, Seating, RoomSpec, WizardAnswers, Overrides, SurfaceElement, Analysis, ListenerReadout, VerificationPreset, Row
  - Overrides: data-model.md `Overrides.length`, `Overrides.width`, `Overrides.height`, `Overrides.lw` as range-constrained optional fields. `Overrides.occupants` is ≥ 0 here; its upper bound is checked in T015.
  - Enums: data-model.md `Opening.kind` and `Opening.wall`.
  - Alpha ranges: data-model.md `Surface.alpha` and `Opening.alpha`.
  - data-model.md `RoomSpec.q`.
- [X] T007 Implement the core physics as pure functions in `backend/sada/physics.py`:
  - `volume`; `surface_total`; net wall area (FR-021)
  - `elements(room)`, returning the absorbing elements: walls net, ceiling, floor, each door, each door gap (area = gap_height × width, α = 1.0), grouped windows, empty seats, occupants × 0.45 (FR-022)
  - `absorption_total`; `t60`; `tau` (c = 343); `room_constant`; `critical_distance`
  - `spl(lw, q, r_const, r)`, with r clamped to ≥ 0.5 m
  - Enforce data-model.md `Analysis.alpha_mean` < 1 by raising `ValueError` with a message naming the largest contributing elements
- [X] T008 [P] Write golden and formula tests first in `backend/tests/test_physics.py`:
  - Build the Lecture 6 Ex. 1 RoomSpec inline: 8 × 4 × 2.8 m; gypsum walls 0.05; window 1 × 0.5 m at 0.18; door 2.2 × 0.6 m at 0.17 with gap 0.015 m; floor and ceiling 0.81; no seats.
  - Assert V = 89.6, net wall area = 65.371, A rounds to 55.43, and T60 rounds to 0.26.
  - Assert Problem 3: `spl(108, 2, 725, 12)` → 86.2 and at 3 m → 91.7.
  - Assert τ·343·A = 4V.
  - Assert Q/(4π r_c²) = 4/R.
  - Assert ᾱ ≥ 1 raises.
- [X] T009 Create the FastAPI app in `backend/sada/main.py`:
  - An `/api` router and `GET /api/health`.
  - Exception handlers that map `ValueError` to 422 and file errors to 400, both with the body `{detail, field}`, per contracts/api.md.
- [X] T010 [P] Write `frontend/src/types.ts`, mirroring data-model.md shapes (RoomSpec, Opening, Analysis, ListenerReadout, VerificationPreset, catalog types). Write `frontend/src/api.ts` with fetch wrappers for every endpoint in contracts/api.md; they surface `detail` from 400/422 responses as readable errors and accept an `AbortSignal`.
- [X] T011 Invoke the frontend-design skill (install it if missing) and set the visual direction of a "polished engineering tool":
  - Write tokens, type scale and the verdict tone colors (good / caution / bad) in `frontend/src/styles.css`.
  - Build `frontend/src/App.tsx`: a header showing "Sada · صدى", screen switching (wizard | workspace | verification) via `useReducer`, English left-to-right throughout (FR-030b).

**Checkpoint**: `uv run pytest` runs; the physics golden tests pass; `npm run build` succeeds; `./run.sh` serves an empty shell

---

## Phase 3: User Story 1 - Describe a room and read its acoustics (Priority: P1) 🎯 MVP

**Goal**: The 12-question multiple-choice wizard builds a room. The workspace shows the room to scale with auto-placed doors and windows, the V / A / T60 / r_c metrics and a verdict, and a side panel that recomputes in under 1 s.

**Independent Test**: Accept every default and build. Expect V = 256 m³, A ≈ 20.0 m², T60 ≈ 2.06 s and a "muddy" verdict. Switch the walls to fabric panels and see the metrics update within 1 s (quickstart scenarios 1–2).

### Tests for User Story 1

- [X] T012 [P] [US1] Write `backend/tests/test_catalog.py`:
  - Catalog validity: data-model.md `Catalog.questions` (≥ 2 options each, valid default); `Option.value` α range and the lecture-fixed values.
  - The default answers give 53 seats and 26 occupants, A ≈ 20.0 m² and T60 ≈ 2.06 s.
  - "1.5 cm gap" with 2 wooden doors gives 2 gap elements of 0.0135 m² each.
  - Curtains replace the window α (FR-004b).
  - Doors and windows never overlap, and each fits its wall (data-model.md `Opening.offset`, `Opening.width`).
  - Out-of-range `Overrides.length` and an `Overrides.occupants` above capacity are rejected.
  - Unknown `WizardAnswers` ids are rejected.
- [X] T013 [P] [US1] Write `backend/tests/test_api.py`:
  - `GET /api/catalog` returns 12 questions.
  - `POST /api/rooms/from-answers` with the defaults gives a RoomSpec; an unknown option gives 422.
  - `POST /api/analyze` with the default room gives the metrics plus a verdict with key `muddy`; a room with ᾱ ≥ 1 gives 422; a source outside the room gives 422.

### Implementation for User Story 1

- [X] T014 [P] [US1] Author `backend/sada/catalog.json` per the data-model.md `Catalog` schema:
  - All 12 questions with exactly the options and values in spec FR-002, and the defaults from the spec Assumptions.
  - `room_type` values carry the `t60_band` and `area_per_seat` from the spec Assumptions; `seating` values carry the `empty_alpha` from the spec Assumptions.
  - `occupant_absorption` 0.45, `door` 0.9 × 2.2 m, `gap_alpha` 1.0, and verdict labels and tones.
- [X] T015 [US1] Implement `backend/sada/catalog.py`:
  - Load the catalog once and validate it (data-model.md `Catalog.questions`, `Option.value`).
  - `from_answers(answers, overrides) -> RoomSpec`:
    - Validate data-model.md `WizardAnswers`.
    - Apply data-model.md `Overrides.length`, `Overrides.width`, `Overrides.height` and `Overrides.lw`.
    - Resolve the surfaces and apply curtains to the window α (FR-004b).
    - Place the doors on wall `E` with each door's gap (data-model.md `Opening.gap_height`).
    - Lay out the windows on `S` and `N` per research R4 (data-model.md `Opening.offset`, `Opening.width`, `Opening.height`).
    - Compute the seats and data-model.md `RoomSpec.occupants` (FR-004d); bound `Overrides.occupants` by that capacity.
    - Set the default data-model.md `RoomSpec.source` per research R4.
    - When the openings no longer fit, raise `ValueError` naming the smallest size that still fits.
- [X] T016 [US1] Extend `backend/sada/physics.py`:
  - Add an opening-fit validation function (data-model.md `Opening.offset`, `Opening.width`, `Opening.height`, `Opening.gap_height`, `RoomSpec.openings`).
  - Add the verdict per research R10, returning data-model.md `Analysis.verdict` with labels and tones from the catalog.
  - Add `analyze(room, listener=None)`, returning the metric fields of `Analysis` (`volume` through `critical_distance`, plus `verdict`) and validating that data-model.md `RoomSpec.source` lies inside the room.
- [X] T017 [US1] Add the routes `GET /api/catalog`, `POST /api/rooms/from-answers` and `POST /api/analyze` in `backend/sada/main.py`, per contracts/api.md
- [X] T018 [US1] Build `frontend/src/wizard/Wizard.tsx`:
  - One question per screen, rendered from `/api/catalog`, with the default pre-selected.
  - Options as keyboard-accessible radio cards, each showing its value; Back and Next; no text inputs (FR-001).
  - The α = 1 − r² note on the floor, ceiling and walls questions (FR-003).
  - A summary screen that calls `/rooms/from-answers` to show the derived seat and occupant counts, links each item back to its question, and has a "Build room" button (FR-005).
- [X] T019 [P] [US1] Build `frontend/src/workspace/TopBar.tsx`: V, A, T60 and r_c with units, and a verdict chip showing the label text and the target band in its tone color (text, not color alone) (FR-009)
- [X] T020 [P] [US1] Build `frontend/src/workspace/RoomView.tsx`:
  - A to-scale SVG plan with walls, doors and windows drawn as segments on their walls, and the source star.
  - Pointer-drag of a door or window along the walls, changing only data-model.md `Opening.wall` and `Opening.offset`, clamped so it fits and does not overlap (FR-007).
- [X] T021 [US1] Build `frontend/src/workspace/SidePanel.tsx`:
  - A select for each of the 12 answers.
  - Sliders for data-model.md `Overrides.length`, `Overrides.width`, `Overrides.height`, `Overrides.occupants` and `Overrides.lw`, within their ranges.
  - Each change calls `/rooms/from-answers` then `/analyze` and shows any 422 `detail` inline (FR-006, FR-011).
  - Report each edit as a short change label (e.g. "walls: painted plaster → fabric panels") through a callback, for US3.
- [X] T022 [US1] Build `frontend/src/workspace/Workspace.tsx` and wire it into `App.tsx`:
  - Hold the RoomSpec, the answers, the overrides and the latest Analysis.
  - Re-run `/analyze` after any room or position change; lay out the TopBar, RoomView and SidePanel.
  - "Build room" on the wizard enters the workspace.

**Checkpoint**: US1 is fully usable on its own (the MVP); quickstart scenarios 1–2 pass

---

## Phase 4: User Story 2 - See the sound field and place the lecturer (Priority: P2)

**Goal**: The user places and drags the source; a toggleable SPL heatmap with a star at the source and a dashed r_c circle refreshes within 1 s.

**Independent Test**: Drag the source to a corner and to the centre. The heatmap and circle follow, and the SPL at a hovered point matches L_W + 10·log10(Q/4πr² + 4/R) (quickstart scenario 3).

### Tests for User Story 2

- [X] T023 [P] [US2] Add heatmap tests to `backend/tests/test_physics.py`:
  - The grid has ≥ 2,500 cells for every room-size option.
  - A sampled cell equals `spl()` at its centre.
  - A cell on the source uses the 0.5 m clamp.
  - `analyze()` on the 35 × 25 × 10 m auditorium finishes in < 200 ms.

### Implementation for User Story 2

- [X] T024 [US2] Add `heatmap(room)` to `backend/sada/physics.py` per research R9: a NumPy-broadcast grid returning data-model.md `Analysis.heatmap` (row-major dB values rounded to 0.1 dB, with min and max). Include it in the `analyze()` output.
- [X] T025 [P] [US2] Build `frontend/src/workspace/Heatmap.tsx`: a canvas under the room SVG that maps dB to a blue→red scale, with a dB legend and a hover tooltip showing the SPL and distance at the pointer (FR-010)
- [X] T026 [US2] Extend `frontend/src/workspace/RoomView.tsx` and `Workspace.tsx`:
  - Click to place the source and pointer-drag to move it, clamped inside the room (data-model.md `RoomSpec.source`).
  - Draw the dashed r_c circle around the star.
  - Add a heatmap toggle.
  - Re-analyze on drag release.

**Checkpoint**: US1 + US2 work; quickstart scenario 3 passes

---

## Phase 5: User Story 3 - Hear your voice anywhere in the room (Priority: P3)

**Goal**: Record, upload or use the test signal; click a listener point to see the readout and hear wet vs dry with waveforms. Changes re-render automatically, and the previous render is kept.

**Independent Test**: With the test signal, a point 1 m away sounds clear and a far corner sounds reverberant and quieter. After switching the walls to fabric panels, a new render arrives on its own and "Previous" plays the old one (quickstart scenario 4).

### Tests for User Story 3

- [X] T027 [P] [US3] Write `backend/tests/test_audio.py`:
  - **Clip reading:** a stereo 44.1 kHz WAV is mixed to mono and resampled to 48 kHz; a 40 s clip is trimmed to 30 s with `trimmed=True`; silent and non-WAV input raise.
  - **RIR:** the direct sample² = Q/(4πr²); Σ tail² = 4/R (relative error < 1e-9); the tail envelope drops 60 dB over T60.
  - **Loudness (SC-005):** with a white-noise dry clip, the wet level difference between r = 1 m and r = 9 m is within 1 dB of the SPL difference.
  - **Speed:** a 5 s render takes < 1 s.
  - **Repeatability:** the same input gives the same output (fixed seed).
- [X] T028 [P] [US3] Add tests to `backend/tests/test_api.py`:
  - `POST /api/render` returns `audio/wav` with the `X-Sada-Peak`, `X-Sada-Rir-Seconds`, `X-Sada-Trimmed` and `X-Sada-Readout` headers; a non-WAV upload gives 400.
  - `GET /api/test-signal` returns a WAV of about 4 s.
  - `POST /api/analyze` with a listener includes the readout, with `inside_rc` true at 0.6 m and false in the far corner.

### Implementation for User Story 3

- [X] T029 [US3] Implement `backend/sada/audio.py` per research R5–R7:
  - `read_clip(bytes)`: scipy wavfile, mono average, `resample_poly` to 48 kHz, trim to 30 s, reject silence, peak-normalize to −12 dBFS.
  - `rir(r, q, R, t60)`: direct impulse plus a seeded exponential noise tail scaled to 4/R, capped at 6 s.
  - `render(dry, room, listener)`: `fftconvolve` with the fixed gain G = √(4π/2), never normalized; returns the wet signal and its peak.
  - `test_signal()`: clicks and Hann-windowed 1 kHz bursts.
  - `to_wav_bytes(float32)`.
- [X] T030 [US3] Add `listener_readout(room, point, analysis)` to `backend/sada/physics.py`, returning data-model.md `ListenerReadout` (with `ListenerReadout.clamped` and `ListenerReadout.inside_rc`). Wire the optional listener into `analyze()`, validating data-model.md `Point.x` and `Point.y` against the room.
- [X] T031 [US3] Add `POST /api/render` (multipart `clip` + `request` JSON; WAV response with the `X-Sada-*` headers) and `GET /api/test-signal` in `backend/sada/main.py`, per contracts/api.md
- [X] T032 [P] [US3] Write `frontend/src/wav.ts`: encode a mono Float32Array at a given sample rate into a 16-bit PCM WAV Blob (container only)
- [X] T033 [P] [US3] Build `frontend/src/voice/Waveform.tsx`: a canvas drawing min/max per pixel column, so the dry and wet waveforms share one time axis (FR-017)
- [X] T034 [US3] Build `frontend/src/voice/VoicePanel.tsx`:
  - **Input:** microphone recording via MediaRecorder, decoded with `decodeAudioData` and encoded with `wav.ts`, up to 30 s; .wav upload; a "Test signal" button. If the microphone is denied, show a message offering upload or the test signal instead.
  - **Render loop:** the data-model.md `VoiceState` transitions, using a 300 ms debounce and an `AbortController`. Current becomes Previous with its change label; an "updating…" flag shows while a render is pending (FR-015a/b).
  - **Gain:** one master `GainNode` set to min(1, 0.95 / the largest `X-Sada-Peak` seen so far), applied to both Previous and Current.
  - **Playback:** dry, wet Current and wet Previous players side by side, with their waveforms.
  - **Notices:** show the trimmed notice and any 400 message, and keep the previous clip on error.
- [X] T035 [US3] Wire the listener into `frontend/src/workspace/RoomView.tsx`, `Workspace.tsx` and the VoicePanel:
  - A click sets the listener marker and calls `/analyze` with the listener.
  - Show the readout: distance (with the clamp note), SPL, direct and reverberant dB and %, and inside/beyond r_c (FR-013).
  - Pass the room, source, listener and change labels from the SidePanel and RoomView to the VoicePanel, so changes trigger renders.

**Checkpoint**: US1–US3 work; quickstart scenario 4 passes (the core live demo)

---

## Phase 6: User Story 4 - Analysis views (Priority: P4)

**Goal**: Three views: Growth & decay, Absorption breakdown (with treat-first), and Field vs distance with the corner SPLs.

**Independent Test**: The −60 dB crossing equals T60, the shares add up to 100%, the treat-first highlight is on the largest S·(1 − α), and the direct and reverberant curves cross at r_c (quickstart scenario 5).

### Tests for User Story 4

- [X] T036 [P] [US4] Add tests to `backend/tests/test_physics.py`:
  - **Breakdown:** shares sum to 1 ± 1e-9; `treat_first` is the treatable element with the largest reflected area and is never seats or occupants (data-model.md `SurfaceElement.treatable`).
  - **Growth & decay:** the level reaches −60 dB at t = T60 ± 0.01 s; the decay slope is 60/T60 dB/s; the intensity approaches W/A.
  - **Field curve:** direct − reverberant changes sign at r_c ± one sample step.
  - **Corners:** 4 entries.

### Implementation for User Story 4

- [X] T037 [US4] Add the following to `backend/sada/physics.py`, all included in `analyze()` output, per data-model.md `Analysis`:
  - `breakdown(room)`: data-model.md `SurfaceElement` fields plus `treat_first` (FR-019).
  - `corners(room)`.
  - `field_curve(room)`: 200 log-spaced points from 0.5 m to the farthest distance.
  - `growth_decay(room)`: 400 points per research R9.
- [X] T038 [P] [US4] Build `frontend/src/analysis/GrowthDecay.tsx` with Recharts: an intensity growth/decay chart with τ marked, and a level-decay chart with the −60 dB reference line and a T60 marker (FR-018)
- [X] T039 [P] [US4] Build `frontend/src/analysis/AbsorptionBreakdown.tsx` with Recharts: a horizontal bar chart of absorption share per element, with m² Sabine in tooltips; highlight the `treat_first` bar and label it "treat first" (FR-019)
- [X] T040 [P] [US4] Build `frontend/src/analysis/FieldVsDistance.tsx` with Recharts: direct, reverberant and total SPL against log distance, with an r_c reference line and a table of the four corner SPLs (FR-020)
- [X] T041 [US4] Add an analysis tab strip (Room | Growth & decay | Absorption | Field vs distance) to `frontend/src/workspace/Workspace.tsx`, fed by the latest Analysis

**Checkpoint**: US1–US4 work; quickstart scenario 5 passes

---

## Phase 7: User Story 5 - Verification mode for the professor (Priority: P5)

**Goal**: Lecture 6 Ex. 1 and Problem 3, showing the printed, golden and computed values with pass marks and the discrepancy note. Lecture 6 Ex. 1 can be opened in the workspace.

**Independent Test**: Every row passes; Lecture 6 Ex. 1 shows A 55.43 / T60 0.26 against the printed 32.70 / 0.82 / 0.44 with the note; Problem 3 shows 86.2 / 91.7 (quickstart scenario 6).

### Tests for User Story 5

- [X] T042 [P] [US5] Add tests to `backend/tests/test_api.py`: `GET /api/verification` returns `lecture6_ex1` and `problem3`; every row has `pass=True` per data-model.md `Row.pass` and `Row.precision`; `lecture6_ex1` has the printed A of 32.70 and the printed T values 0.82 / 0.44, a non-empty discrepancy note, and a `room`; `problem3` has no `room`

### Implementation for User Story 5

- [X] T043 [US5] Implement `backend/sada/verification.py`:
  - **`lecture6_ex1`:** an explicit RoomSpec built from spec User Story 5, with source "Lecture 6, Example Problem 1, p. 15". Rows are computed through the `physics.py` functions, with the golden and printed values from the data-model.md `VerificationPreset` table, data-model.md `Row.pass` and `Row.precision`, and the discrepancy note text from spec User Story 5.
  - **`problem3`:** R = 725, Q = 2, L_W = 108, with rows at 12 m and 3 m.
- [X] T044 [US5] Add `GET /api/verification` in `backend/sada/main.py`, per contracts/api.md
- [X] T045 [US5] Build `frontend/src/verify/Verification.tsx`:
  - A table per preset: quantity, lecture printed, Sada computed, pass mark, note.
  - "Open in workspace" for `lecture6_ex1`, which loads its RoomSpec and bypasses the wizard.
  - In `SidePanel.tsx`, for a preset room: surface questions replace that surface's α with the chosen catalog option, sliders still apply, and the other questions are disabled (spec Edge Cases).

**Checkpoint**: All five stories work; quickstart scenario 6 passes

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T046 [P] Write a root `README.md`: what Sada is, the `./run.sh` command, how to run the tests, a project layout summary, and a pointer to `specs/001-room-acoustics-simulator/quickstart.md`
- [X] T047 [P] Run an accessibility pass over `frontend/src/` with the design:accessibility-review skill: keyboard reachability of the wizard options, sliders and players; visible focus; verdict and pass marks not shown by color alone; contrast of heatmap legend text
- [X] T048 Run the full quickstart.md validation:
  - `cd backend && uv run pytest -q` passes.
  - `cd frontend && npx tsc --noEmit && npm run build` passes.
  - Manual scenarios 1–7 pass in the browser, including SC-002 (< 1 s updates) and SC-003 (wet audio < 3 s).
  - Fix any failures found.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none
- **Foundational (Phase 2)**: needs Setup; blocks all stories
- **US1 (Phase 3)**: needs Foundational. It is the MVP, and every later story's UI lives inside its workspace
- **US2 (Phase 4)**: needs US1 (RoomView, Workspace)
- **US3 (Phase 5)**: needs US1. Its backend tasks (T027–T031) need only Foundational; its listener-click UI needs RoomView from US1. It does not need US2
- **US4 (Phase 6)**: backend (T036–T037) needs only Foundational; UI tabs need US1's Workspace
- **US5 (Phase 7)**: backend (T042–T044) needs only Foundational; "Open in workspace" needs US1
- **Polish (Phase 8)**: after all the stories you want are done

### Within Each Story

Backend tests → physics/catalog/audio → routes → frontend components → wiring in Workspace

### Shared-file notes

- `backend/sada/physics.py` is extended by T007, T016, T024, T030 and T037. These tasks touch the same file, so do them in order and not in parallel.
- `backend/sada/main.py` is extended by T009, T017, T031 and T044, also in order.
- `frontend/src/workspace/RoomView.tsx` and `Workspace.tsx` are extended by US1, US2, US3 and US4, in story order.

### Parallel Opportunities

- Setup: T003, T004 and T005 together after T002
- Foundational: T008 and T010 alongside T007 and T009
- US1: T012, T013 and T014 together; then T019 and T020 alongside T018
- US3: T027, T028, T032 and T033 together
- US4: T038, T039 and T040 together after T037
- Across stories, after US1: the backend tasks of US3 (T027–T031), US4 (T036–T037) and US5 (T042–T044) can proceed in parallel with US2's frontend work, as long as `physics.py` and `main.py` edits are serialized

---

## Parallel Example: User Story 1

```bash
# Tests and catalog data together:
Task: "Write backend/tests/test_catalog.py (T012)"
Task: "Write backend/tests/test_api.py (T013)"
Task: "Author backend/sada/catalog.json (T014)"

# After T017, frontend components together:
Task: "Build frontend/src/workspace/TopBar.tsx (T019)"
Task: "Build frontend/src/workspace/RoomView.tsx (T020)"
```

## Parallel Example: User Story 3

```bash
Task: "Write backend/tests/test_audio.py (T027)"
Task: "Add render/test-signal API tests to backend/tests/test_api.py (T028)"
Task: "Write frontend/src/wav.ts (T032)"
Task: "Build frontend/src/voice/Waveform.tsx (T033)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 Setup, then Phase 2 Foundational. The golden physics tests already pass at this point.
2. Phase 3 (US1): the wizard, workspace, metrics, verdict and side panel.
3. **STOP and VALIDATE**: quickstart scenarios 1–2. You can already show the professor the T60 and the verdict.

### Incremental Delivery

1. Add US2 (the heatmap) and demo the sound field.
2. Add US3 (voice) for the signature "hear it" demo; this is the highest-value increment after the MVP.
3. Add US4 (analysis views).
4. Add US5 (verification table), then Polish.

---

## Notes

- [P] = different files, with no dependency on an incomplete task
- Every UI task follows the design direction set in T011 (frontend-design skill)
- Commit after each task or logical group, and stop at any checkpoint to validate
