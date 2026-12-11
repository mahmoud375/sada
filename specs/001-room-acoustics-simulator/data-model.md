# Data Model: Sada

All entities are in-memory request/response shapes; nothing is persisted. Units are SI (m, m², m³, s, dB). Coordinates: x ∈ [0, L] along the length, y ∈ [0, W] along the width. Walls: `S` (y = 0, length L), `N` (y = W, length L), `W` (x = 0, length W), `E` (x = L, length W).

## Option catalog (`backend/sada/catalog.json`, read-only)

```text
Catalog
├── questions: Question[]            # in wizard order (FR-002)
├── occupant_absorption: 0.45        # m² Sabine per occupant
├── door: { width: 0.9, height: 2.2 }
├── gap_alpha: 1.0
└── verdicts: { ideal|dry|live|muddy: { label, tone: good|caution|bad } }

Question { id, title, help?, options: Option[], default: option_id }
Option   { id, label, value: <question-specific> }
```

What each question's `value` holds:

| Question id | value fields |
|-------------|--------------|
| `room_type` | `t60_band: [lo, hi]`, `area_per_seat` (m²) |
| `size` | `length`, `width`, `height` |
| `floor`, `ceiling`, `walls` | `alpha` |
| `curtains` | `alpha` or `null` (none) |
| `doors` | `count`, `alpha` |
| `door_gap` | `height` (m; 0 = none) |
| `windows` | `fraction` (of gross wall area), `per_wall` (count; 1 = continuous strip) |
| `seating` | `empty_alpha` (m² per empty seat; `null` = no fixed seating) |
| `occupancy` | `fraction` (0, 0.25, 0.5, 1) |
| `speaker` | `lw` (dB) |
| `source_position` | `q` |

**Validation (catalog load / test)**: every question has ≥ 2 options and a valid default; every α ∈ [0, 1]; lecture-fixed values present (gypsum 0.05, wood/plywood 0.17, glass 0.18, acoustic tiles 0.81).

## WizardAnswers

`{ [question_id]: option_id }` for all 12 questions. Unknown ids → 422.

## Overrides (side-panel sliders, all optional)

| Field | Range |
|-------|-------|
| `length`, `width` | 2–50 m |
| `height` | 2–15 m |
| `occupants` | 0 … seat count (or standing capacity) |
| `lw` | 50–120 dB |

## RoomSpec (resolved room; the input to every calculation)

| Field | Type | Notes |
|-------|------|-------|
| `name` | string | e.g. "Standard classroom" or "Lecture 6 Ex. 1" |
| `room_type` | string | catalog id or `"preset"` |
| `t60_band` | [float, float] | target band for the verdict |
| `length`, `width`, `height` | float | m |
| `walls`, `ceiling`, `floor` | Surface | `{ label, alpha }` |
| `openings` | Opening[] | doors and windows |
| `seating` | Seating | `{ label, seats, empty_alpha }` |
| `occupants` | int | 0 ≤ occupants ≤ capacity |
| `lw` | float | dB |
| `q` | float | 1 or 2 |
| `source` | Point | default placement per research R4 |

**Opening** `{ id, kind: door|window, label, width, height, alpha, wall: S|N|W|E, offset, gap_height }`
- `offset`: distance from the wall's start to the opening's start along the wall (m). Drag changes only `wall`/`offset`.
- `gap_height`: doors only, m (0 = no gap). Becomes a separate element of area `gap_height × width`, α = 1.0.
- Windows with curtains: `alpha` = curtain α, `label` names the curtain (FR-004b).

**Point** `{ x, y }` in m.

**Validation rules**
- Each opening fits on its wall: `0 ≤ offset`, `offset + width ≤ wall length`; openings on the same wall do not overlap; `height (+ gap) ≤ H`.
- Σ (opening + gap areas) < gross wall area.
- `source` and listener lie inside [0, L] × [0, W].
- ᾱ < 1 (checked in analysis; 422 otherwise).

**Derivation from answers (FR-004c/d)**
- `seats = floor(L·W / area_per_seat)`; with no fixed seating `seats` is the standing capacity and `empty_alpha = 0`.
- `occupants = round(seats × fraction)` unless overridden.
- Window area = `fraction × 2(L+W)H`, half on `S`, half on `N`, laid out per research R4.
- Doors: `count` doors of 0.9 × 2.2 m on `E`, evenly spaced; each with the chosen gap.

## Surface element (derived, in Analysis.breakdown)

`{ element, label, area, alpha, absorption = area·alpha, share = absorption / A, reflected = area·(1 − alpha), treatable }`

Elements: `walls` (net), `ceiling`, `floor`, one per door, one per door gap, `windows` (grouped), `empty_seats` (area = count, alpha = empty_alpha), `occupants` (area = count, alpha = 0.45). Seats/occupants have `treatable = false`.

## Analysis (output of `/api/analyze`)

| Field | Formula / content |
|-------|-------------------|
| `volume` | V = L·W·H |
| `surface_total` | S = 2(L+W)H + 2LW |
| `absorption_total` | A = Σ elements (FR-022) |
| `alpha_mean` | ᾱ = A / S |
| `t60` | 0.161·V / A |
| `tau` | 4V / (A·343) |
| `decay_rate` | 60 / T60 dB/s |
| `room_constant` | R = S·ᾱ / (1 − ᾱ) |
| `critical_distance` | r_c = √(Q·R / 16π) |
| `verdict` | `{ key, label, tone, band }` per research R10 |
| `breakdown` | Surface element[], `treat_first` = element id |
| `heatmap` | `{ nx, ny, dx, dy, values[ny·nx] (dB), min, max }` |
| `corners` | 4 × `{ x, y, spl }` |
| `field_curve` | `[{ r, direct, reverberant, total }]` in dB |
| `growth_decay` | `{ intensity: [{ t, i }], level: [{ t, db }], steady }` |
| `listener` | optional ListenerReadout |

**ListenerReadout** `{ point, distance, clamped (r < 0.5 m), spl, direct_db, reverberant_db, direct_share, inside_rc }`
- direct_db = L_W + 10·log10(Q/4πr²); reverberant_db = L_W + 10·log10(4/R); direct_share = (Q/4πr²) / (Q/4πr² + 4/R).

## Render (output of `/api/render`)

WAV (float32, 48 kHz, mono) plus metadata headers: `peak`, `rir_seconds`, `trimmed` (bool), `listener` readout. The frontend keeps:

**VoiceState** (frontend only) `{ dry: Blob, current?: RenderResult, previous?: RenderResult, pending: bool, master_gain }`
**RenderResult** `{ wav: Blob, peak, changeLabel, readout }`

State transitions: `idle → pending` (debounced change) → `current` set; prior `current` → `previous`. A newer change aborts an in-flight render; the old `current` stays playable (FR-015a/b).

## VerificationPreset (output of `/api/verification`)

`{ id, title, source, rows: Row[], room?: RoomSpec, note? }`
**Row** `{ quantity, unit, printed?, golden, computed, precision, pass, note? }` with `pass = round(computed, precision) == round(golden, precision)`.

| Preset | Golden rows |
|--------|-------------|
| `lecture6_ex1` | V 89.6 · net wall 65.371 → 3.269 · door 1.32 → 0.224 · gap 0.009 → 0.009 · window 0.5 → 0.090 · floor+ceiling 64 → 51.84 · A 55.43 (printed 32.70) · T60 0.26 (printed 0.82 / 0.44) |
| `problem3` | R 725, Q 2, L_W 108 → 86.2 dB @ 12 m, 91.7 dB @ 3 m (printed = golden) |
