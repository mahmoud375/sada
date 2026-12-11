# Quickstart & Validation Guide: Sada

## Prerequisites

- Python 3.12+ and [uv](https://docs.astral.sh/uv/)
- Node.js 20+ and npm
- Chromium or Firefox, a microphone (optional: the test signal works without one), and speakers or headphones

## Run (one command)

```bash
./run.sh
```

This installs dependencies the first time, starts the backend on :8000 and the frontend on :5173, and prints `Open http://localhost:5173`. Ctrl-C stops both.

## Automated checks

```bash
cd backend && uv run pytest -q
```
Expected: everything passes, including:
- the golden tests: A = 55.43 m² and T60 = 0.26 s for Lecture 6 Ex. 1; 86.2 dB and 91.7 dB for Problem 3;
- the SC-005 loudness test;
- the SC-003 render-time test.

```bash
cd frontend && npx tsc --noEmit && npm run build
```
Expected: no type errors, and the build succeeds.

## Manual validation scenarios

Each scenario lists the spec story it checks. Values come from [data-model.md](data-model.md) and the API from [contracts/api.md](contracts/api.md).

1. **Defaults build a muddy classroom (US1, SC-004)**
   - Open the app and press Next on all 12 questions. Check that every screen offers only fixed options showing their values, with no text fields.
   - The summary shows 53 seats and 26 occupants. Press "Build room".
   - Expected: the top bar shows V = 256 m³, A ≈ 20.0 m², T60 ≈ 2.06 s, and the verdict "speech gets muddy" in red. The room drawing has 1 door on the short wall opposite the source and 3 windows on each long wall.
2. **Treating the room (US1)**
   - In the side panel, set Walls to "Fabric acoustic panels".
   - Expected: T60 drops sharply and the verdict changes, all within 1 s.
   - Set Door gap to "1.5 cm". Expected: the absorption breakdown shows a door-gap bar of 0.0135 m².
3. **Heatmap and source (US2)**
   - Toggle the heatmap on and drag the source to a corner.
   - Expected: the star, the dashed r_c circle and the heatmap follow within 1 s. Hovering a point shows SPL = L_W + 10·log10(Q/4πr² + 4/R).
4. **Hearing the room (US3, SC-003, SC-005, SC-006)**
   - Choose "Test signal". Click 1 m from the source, then the far corner.
   - Expected: wet audio is ready within 3 s of each click. The far point is quieter, with a relatively longer tail, and the readout says "beyond r_c". The near point says "inside r_c".
   - Change the walls to fabric panels. Expected: a new render arrives with no button press, and "Previous" plays the plaster version for comparison.
   - Record your own voice and repeat. Then deny the microphone permission once: the app offers upload or the test signal instead.
5. **Analysis views (US4)**
   - Growth & decay: the −60 dB crossing equals the displayed T60.
   - Absorption breakdown: the shares add up to 100%, and the treat-first highlight is on the surface with the largest S·(1 − α).
   - Field vs distance: the direct and reverberant curves cross at r_c, and four corner SPLs are listed.
6. **Verification mode (US5, SC-001)**
   - Open Verification, then Lecture 6 Ex. 1. Expected: the computed column shows A 55.43 m² and T60 0.26 s, all rows pass, the printed column shows 32.70 m² and 0.82 s / 0.44 s, and the discrepancy note is visible.
   - Problem 3: 86.2 dB at 12 m and 91.7 dB at 3 m, both pass.
   - "Open in workspace" on Lecture 6 Ex. 1 loads the 8 × 4 × 2.8 m room, which can then be heard.
7. **Edge cases**
   - Upload a non-WAV or silent file: you get a message, and the previous clip stays loaded.
   - Upload a 40 s WAV: it is trimmed to 30 s, with a notice.
   - Click on the source itself: the distance is clamped to 0.5 m and flagged.
