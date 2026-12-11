# Feature Specification: Sada (صدى) — Room Acoustics & Reverberation Simulator

**Feature Branch**: `001-room-acoustics-simulator`

**Created**: 2026-11-26

**Status**: Draft

**Input**: User description: "Build Sada (صدى) — an interactive Room Acoustics & Reverberation Simulator for a university Architectural Acoustics course. It turns the closed-space acoustics laws into a live design and simulation tool: the user describes a real lecture room, sees how sound behaves inside it, and HEARS their own voice as it would sound at any point in that room."

## Clarifications

### Session 2026-11-26

- Q: Which language should the app's interface be in: English, Arabic, or both? → A: English everywhere; the product name appears as "Sada · صدى".
- Q: How much sound should each seated person absorb: should Sada use the value from your course notes, or a standard textbook value? → A: 0.45 m² Sabine per seated person, the typical value at 500 Hz.
- Q: How many doors and windows can a room have: exactly one of each, or any number? → A: Superseded. The wizard becomes 12 multiple-choice questions with fixed values taken from a catalog (room type, size, floor, ceiling, walls, curtains, doors + gap, windows as % of wall, seating, occupancy, speaker, source position). Doors are 1–2 at a standard size and windows are a % of wall area, both placed automatically and draggable later. There is no free text in the wizard; sliders exist only in the side panel. The verification presets bypass the wizard.
- Q: What reverberation time should count as ideal for each room type, given that the verdict now depends on the room type you pick? → A: Lecture room 0.4–0.6 s · Meeting room 0.4–0.6 s · Amphitheater 0.6–0.9 s · Multi-purpose hall 0.8–1.2 s · Auditorium / theater 0.9–1.3 s (500 Hz).
- Q: When a listener point is already chosen and you change something about the room (walls, occupancy, the source's position), should the wet audio re-render automatically, or only when you press a "Render" button? → A: Automatically, once the input stops changing; the previous render is kept so the two can be played back to back.

## User Scenarios & Testing *(mandatory)*

The single user is a student or engineer building a course project and demoing it live to a professor. All stories below belong to one feature; they are ordered so that each one, built on the ones before it, is a demoable increment.

### User Story 1 - Describe a room and read its acoustics (Priority: P1)

The user answers a 12-question wizard. There is one question per screen, every question is multiple choice, and there is no free-text input. The questions cover: room type, room size, floor, ceiling, walls, window curtains, doors (plus an optional door gap), windows, seating, occupancy, speaker, and source position. Each option maps to fixed values (α at 500 Hz, dimensions, power level, directivity). A summary screen ends in "Build room". The workspace then shows the room to scale from above with doors and windows placed automatically on the walls, and a top bar with volume V, total absorption A, reverberation time T60 and critical distance r_c. It also shows a color-coded verdict that compares T60 with the target band for the chosen room type.

**Why this priority**: The numbers the course is about (V, A, T60, r_c) come from this alone. Without it nothing else can be computed or heard.

**Independent Test**: Complete the wizard with the defaults, press "Build room", and check that every top-bar metric matches a hand calculation from the same inputs.

**Acceptance Scenarios**:

1. **Given** a first-time user on the first wizard step, **When** they press Next on every step without changing anything, **Then** a valid room is built and all four metrics plus a verdict appear.
2. **Given** a built "Lecture room / classroom" with T60 between 0.4 s and 0.6 s, **When** the workspace shows, **Then** the verdict reads "ideal for speech/teaching" in the "good" color.
3. **Given** a built "Lecture room / classroom" with T60 above 1.0 s, **When** the workspace shows, **Then** the verdict reads that speech will be muddy, in the "bad" color.
4. **Given** a built room, **When** the user changes the wall answer in the side panel (e.g. painted plaster → fabric acoustic panels), **Then** A, T60, r_c and the verdict all update within 1 second without rebuilding the room.
5. **Given** any wizard screen, **When** it is shown, **Then** it offers only fixed options, each showing its value (α, size or dB), and has no free-text field.
6. **Given** "1 wooden door" (2.2 m × 0.9 m), **When** the user picks the "1.5 cm gap" option, **Then** a 0.0135 m² fully absorbing element (α = 1.0) appears in the absorption total and the net wall area shrinks by 0.0135 m².
7. **Given** a built room, **When** the user drags a door or window along the walls, **Then** it moves within the walls and the metrics do not change (areas are unchanged).

---

### User Story 2 - See the sound field and place the lecturer (Priority: P2)

On the room drawing the user places the lecturer (sound source) by clicking or dragging. A toggleable heatmap colors the whole floor by sound pressure level (red = loud/clear, blue = weaker), marks the source with a star, and draws a dashed circle of radius r_c around it.

**Why this priority**: It makes the direct/reverberant split visible at a glance and is the setup for listening in Story 3.

**Independent Test**: Place the source in a corner and then in the center; check that the heatmap and r_c circle move with it and that the SPL at a few sampled points matches the formula.

**Acceptance Scenarios**:

1. **Given** a built room, **When** the user drags the source to a new spot, **Then** the star, the r_c circle and the heatmap follow, refreshing within 1 second of release.
2. **Given** the heatmap is on, **When** the user hovers or inspects any floor point, **Then** the SPL shown there equals L_W + 10·log10(Q/(4πr²) + 4/R) for that point's distance r, to 0.1 dB.
3. **Given** the user tries to drop the source outside the room, **When** they release, **Then** the source is kept inside the room boundary.

---

### User Story 3 - Hear your voice anywhere in the room (Priority: P3)

The user records a short sentence from the microphone, uploads a .wav file, or picks the built-in test tone. They click any point in the room and it becomes the listener. The app shows the distance to the source, the SPL there, the direct and reverberant contributions, and whether the point is inside or beyond r_c. It plays the voice as heard at that point ("wet") and the original ("dry") side by side, and shows both waveforms so the reverberation tail is visible.

**Why this priority**: This is the product's signature moment in the demo, and it needs Stories 1 and 2 to exist first.

**Independent Test**: Use the test tone, place the listener 1 m from the source and then in the far corner, and confirm by ear and by waveform that the far point has a relatively louder, longer tail and lower overall level.

**Acceptance Scenarios**:

1. **Given** a recorded or uploaded voice clip of about 5 s, **When** the user clicks a listener point, **Then** playable wet audio is ready within 3 seconds.
2. **Given** two listener points whose computed SPL differs by X dB, **When** the user plays the wet audio at both, **Then** their loudness differs by X dB ±1 dB; loudness is never normalized per point.
3. **Given** a listener point, **When** the user switches the walls from painted plaster to fabric acoustic panels, **Then** a new wet render arrives without any button press, the earlier render stays available as "Previous", and playing them back to back shows an audibly and visibly shorter tail in the new one.
4. **Given** the user denies microphone access, **When** they try to record, **Then** the app explains this and offers upload or the test tone instead.
5. **Given** a listener inside r_c, **When** its readout is shown, **Then** it says the direct field dominates there; beyond r_c it says the reverberant field dominates.

---

### User Story 4 - Analysis views (Priority: P4)

Three views explain the room:
- **Growth & decay**: intensity rising to steady state and falling after the source stops, with time constant τ; plus the level decay in dB crossing the −60 dB line at exactly T60.
- **Absorption breakdown**: a bar chart of each element's share of total absorption (walls, ceiling, floor, doors, door gaps, windows, seats, occupants), highlighting the largest reflective surface to treat first.
- **Field vs distance**: direct, reverberant and total SPL against distance from the source with r_c marked, plus the SPL at the four room corners.

**Why this priority**: These views support the course explanation, but the core demo works without them.

**Independent Test**: For a known room, read τ, T60, the absorption shares and the corner SPLs off the views and compare them with hand calculations.

**Acceptance Scenarios**:

1. **Given** a built room, **When** the user opens Growth & decay, **Then** the dB decay line reaches −60 dB at a time equal to the displayed T60 (to 0.01 s) and its slope is 60/T60 dB/s.
2. **Given** a built room, **When** the user opens Absorption breakdown, **Then** the shares add up to 100% and the treat-first highlight sits on the surface with the largest area × (1 − α), i.e. the most reflected energy.
3. **Given** a built room, **When** the user opens Field vs distance, **Then** the direct and reverberant curves cross at r_c.

---

### User Story 5 - Verification mode for the professor (Priority: P5)

A dedicated mode loads the lecture problems as presets. For each quantity it shows the value printed in the lecture, the value Sada computes, and a short note wherever the two differ. Each computed value is marked pass/fail against a verified reference value (the "golden" value).

- **Lecture Problem 1 (Lecture 6, Example Problem 1, p. 15 — Sabine, 500 Hz)**: room 8 m × 4 m × 2.8 m. Four walls of gypsum board (α = 0.05), except a glass window 1 m × 0.5 m (α = 0.18) and a plywood-paneled door 2.2 m × 0.6 m (α = 0.17) with a gap underneath 1.5 cm high × 0.6 m wide treated as a complete absorber (α = 1.0). Floor and ceiling 8 m × 4 m each, α = 0.81.

  | Quantity | Lecture printed | Golden (computed from the lecture's own inputs) |
  |----------|-----------------|------------------------------------------------|
  | V | 89.6 m³ | 89.6 m³ |
  | Net gypsum wall area | — | 65.371 m² → 3.269 m² Sabine |
  | Door | — | 1.32 m² → 0.224 m² Sabine |
  | Door gap | — | 0.009 m² → 0.009 m² Sabine |
  | Window | — | 0.5 m² → 0.090 m² Sabine |
  | Floor + ceiling | — | 64 m² → 51.84 m² Sabine |
  | Total absorption A | 32.70 m² | 55.43 m² |
  | T60 | 0.82 s (formula line); 0.44 s (text below) | 0.26 s |

  Discrepancy note shown in the app: the lecture's printed A = 32.70 m² does not equal the sum of its own terms (55.43 m²). Its printed T = 0.82 s also does not follow from its own formula, since 0.161 × 89.6 / 32.70 = 0.44 s, which is the figure in the text below it. Sada computes from the stated inputs, giving A = 55.43 m² and T60 = 0.26 s.

- **Lecture Problem 3 (direct + reverberant)**: R = 725 m², Q = 2, L_W = 108 dB. Lecture and golden agree: 86.2 dB at 12 m and 91.7 dB at 3 m.

**Why this priority**: It proves the physics is exact, which is what the professor grades, but it reuses the calculations of Stories 1–4.

**Independent Test**: Open each preset and check that every computed value equals its golden value at the precision shown in the table.

**Acceptance Scenarios**:

1. **Given** verification mode, **When** the user opens Problem 3, **Then** the computed values show 86.2 dB at 12 m and 91.7 dB at 3 m, both marked pass, with no discrepancy note.
2. **Given** verification mode, **When** the user opens Problem 1, **Then** the computed column shows V = 89.6 m³, A = 55.43 m² and T60 = 0.26 s, each marked pass. The lecture column shows A = 32.70 m² and T = 0.82 s / 0.44 s, and the discrepancy note is visible next to A and T60.
3. **Given** a verification preset is open, **When** the user chooses "open in workspace", **Then** that room loads into the workspace so it can be heard (Problem 1 only; Problem 3 has no room geometry).

---

### Edge Cases

- **Listener on the source**: distances below 0.5 m are treated as 0.5 m (the formula diverges at r = 0), and the readout says so.
- **Total absorption reaches the total surface area** (ᾱ ≥ 1, e.g. a small room lined with acoustic panels and tiles and packed with people): the room constant is undefined, so the app blocks the configuration and explains which input caused it.
- **Openings that no longer fit** (side-panel sliders shrink the room until doors plus windows cannot be placed without overlap): the slider stops at the smallest size that still fits, and says why.
- **Slider ranges**: length and width 2–50 m, height 2–15 m, occupants 0 up to the derived seat count (or the standing capacity with "No fixed seating"), L_W 50–120 dB.
- **"Curtains" chosen with "No windows"**: allowed; it has no effect, and the summary marks it as such.
- **Verification presets** use data outside the wizard options (e.g. floor α = 0.81, a 1 m × 0.5 m window, a 2.2 m × 0.6 m door). They load directly and bypass the wizard; editing such a room in the side panel switches the changed surface to a catalog option.
- **Uploaded file that is not a readable .wav**, or is silent: rejected with a message; the previous clip stays loaded.
- **Clip longer than 30 s**: only the first 30 s are used, and the user is told.
- **Stereo or unusual sample-rate files**: mixed to mono and resampled transparently.
- **Input changed while wet audio is rendering**: the stale result is discarded and never played as Current. The last completed render stays playable, marked "updating…", until the new one arrives.
- **Clipping**: if a wet render would clip, all renders are attenuated by one shared gain, so near/far differences survive.

## Requirements *(mandatory)*

### Functional Requirements

**Onboarding wizard**

- **FR-001**: The system MUST collect inputs through a wizard with one question per screen and Back and Next on every screen. Every question MUST be multiple choice with one option pre-selected (the defaults are in Assumptions), so pressing Next throughout yields a valid room. The wizard MUST have no free-text or "Other" fields.
- **FR-002**: The wizard MUST ask these 12 questions in this order, with exactly these options and values (α at 500 Hz):

  | # | Question | Options → values |
  |---|----------|------------------|
  | 1 | Room / event type (sets the target T60 band, FR-009, and seating density) | Lecture room / classroom · Amphitheater (مدرج) · Meeting room · Auditorium / theater · Multi-purpose hall |
  | 2 | Room size (L × W × H) | Small classroom 8×6×3 m · Standard classroom 10×8×3.2 m · Lecture hall 15×12×4 m · Large amphitheater 25×20×6 m · Auditorium 35×25×10 m · Lecture 6 example 8×4×2.8 m |
  | 3 | Floor | Ceramic / porcelain tiles 0.01 · Marble / terrazzo 0.01 · Bare concrete / screed 0.02 · Vinyl / linoleum 0.03 · Wood / parquet 0.10 · Thin carpet 0.14 · Thick carpet with underlay 0.57 |
  | 4 | Ceiling | Painted concrete / plaster 0.02 · Gypsum board 0.05 · Wood panels 0.10 · Suspended acoustic tiles 0.81 (Lecture 6 Ex. 1 value) |
  | 5 | Walls (all four) | Painted plaster / concrete 0.02 · Painted brick 0.02 · Ceramic tiles 0.01 · Gypsum board 0.05 (lecture) · Wood / plywood paneling 0.17 (lecture) · Fabric acoustic panels 0.80 |
  | 6 | Window curtains | None · Light curtains 0.15 · Heavy drapes 0.55 |
  | 7a | Doors (each 2.2 m × 0.9 m) | 1 wooden door 0.17 · 2 wooden doors 0.17 · 1 glass door 0.18 · 1 metal door 0.02 |
  | 7b | Door gap (per door, across its width) | None · 1.5 cm gap, α = 1.0 (lecture example) |
  | 8 | Windows (glass 0.18) | None · Few small windows (5% of wall area) · Several windows (15%) · Large glass walls (30%) |
  | 9 | Seating (absorption per empty seat) | No fixed seating · Plastic / wooden chairs · Wooden tiered benches (مدرجات) · Upholstered seats |
  | 10 | Occupancy | Empty · Quarter full · Half full · Full |
  | 11 | Speaker | Unamplified voice L_W 70 dB · Voice with microphone + speakers 90 dB · Loud PA system 108 dB |
  | 12 | Source position | Standing on the floor / stage Q = 2 · Elevated / free space Q = 1 |

  Arabic terms in parentheses are part of the option labels (an exception to FR-030b).
- **FR-003**: Each option MUST show its value next to its label: α, dimensions or dB. Surface questions MUST carry a short note that α = 1 − r², the fraction of incident sound energy absorbed.
- **FR-004**: Every option value (α, dimensions, door size, window %, seat absorption, seating density, L_W, Q, target T60 bands) MUST come from one editable option catalog, so a value can be corrected without changing app behavior. Gypsum, wood / plywood and glass MUST be 0.05, 0.17 and 0.18, and suspended acoustic tiles 0.81, to match the lecture.
- **FR-004a**: The door gap MUST be treated as a separate surface element with area = gap height × door width (0.015 m × 0.9 m = 0.0135 m² per door) and α = 1.0, never offered as a material.
- **FR-004b**: Window curtains MUST replace the glass α over the window area with the curtain's α (curtains are drawn). With no windows, the curtain question has no effect, and the summary shows that.
- **FR-004c**: Window area MUST be the chosen % of the total gross wall area, spread across the walls. Doors and windows MUST be placed automatically on the walls without overlapping each other.
- **FR-004d**: Seat count MUST be the floor area divided by the room type's area per seat, rounded down. Occupants = seat count × the occupancy fraction (0, ¼, ½, 1), rounded to the nearest person. Each occupied seat contributes 0.45 m² Sabine, and each empty seat contributes its seating type's empty-seat value. With "No fixed seating", empty seats contribute nothing and occupants still contribute 0.45 m² each.
- **FR-005**: The wizard MUST end with a summary screen listing every answer with its values and the derived seat and occupant counts, plus a "Build room" action; each summary item MUST link back to its question.
- **FR-006**: Side-panel sliders (FR-011) MUST stay within valid ranges (see Edge Cases), and any configuration that is physically invalid MUST be blocked with a plain-language explanation.

**Workspace**

- **FR-007**: The workspace MUST draw the room to scale, viewed from above, with each door and window shown as a segment on its wall. The user MUST be able to drag each door or window along the walls; this changes only the drawing, not the areas.
- **FR-008**: The user MUST be able to place the source by clicking and move it by dragging, constrained to the room interior.
- **FR-009**: A top bar MUST show V, A, T60 and r_c with units, plus a verdict against the target band [T_lo, T_hi] of the chosen room type: within the band, "ideal" (good color); below T_lo, "too dry / dead" (caution color); above T_hi up to T_hi + 0.4 s, "acceptable / slightly live" (caution color); above T_hi + 0.4 s, "speech gets muddy" (bad color). For "Lecture room / classroom" the band is 0.4–0.6 s, so the verdict is "muddy" above 1.0 s. The target bands per room type are listed in Assumptions.
- **FR-010**: A toggleable heatmap MUST color the whole floor by SPL, using a sample grid of at least 2,500 points, with red for loud and blue for weaker, a legend in dB, a star at the source and a dashed circle of radius r_c.
- **FR-011**: A side panel MUST allow changing every wizard answer after the room is built, plus sliders for fine-tuning room length, width and height, occupancy (number of occupants) and source power level L_W. These sliders are the only free numeric inputs in the app. Every metric, drawing and open view MUST update within 1 second of a change. Changing the dimensions keeps the window % and recomputes the seat count.

**Voice**

- **FR-012**: The user MUST be able to provide a dry signal by (a) recording from the microphone (up to 30 s), (b) uploading a .wav file, or (c) choosing a built-in test signal (short clicks/tone bursts suited to hearing the tail).
- **FR-013**: Clicking any point in the room MUST make it the listener and show: distance to source (m), SPL (dB), direct and reverberant contributions (each in dB and as a % of total energy), and whether the point is inside or beyond r_c.
- **FR-014**: For the listener point the system MUST build a room impulse response made of a direct impulse with energy Q/(4πr²), followed by a random reflection tail whose total energy is 4/R and which decays exponentially, falling 60 dB over T60.
- **FR-015**: The wet signal MUST be the dry signal convolved with that impulse response, at the clip's full length plus the tail.
- **FR-015a**: While a listener point and a dry clip are set, any change to the room, source or listener MUST trigger a new wet render automatically, once the input has been unchanged for 300 ms. No button press is needed.
- **FR-015b**: When a new render replaces the old one, the old render MUST be kept as "Previous", labelled with what changed (e.g. "walls: painted plaster → fabric panels"), so the user can play Previous and Current back to back and see both waveforms. Only the latest previous render is kept.
- **FR-016**: Wet renders MUST share one fixed gain reference across all listener points and materials, so loudness differences between points match their SPL differences (±1 dB). They MUST never be normalized per render.
- **FR-017**: The user MUST be able to play dry and wet audio side by side, and see both waveforms on a common time axis so the tail is visible.

**Analysis views**

- **FR-018**: A Growth & decay view MUST plot I(t) = (W/A)(1 − e^(−t/τ)) up to steady state, then the exponential decay after the source stops, label τ = 4V/(A·c), and plot the level decay in dB with a −60 dB line crossed exactly at T60.
- **FR-019**: An Absorption breakdown view MUST show each element's absorption (m² Sabine) and its % share of A for walls (net of openings), ceiling, floor, doors, door gaps, windows (glass or curtains), empty seats and occupants, and highlight the surface to treat first, defined as the one with the largest S·(1 − α).
- **FR-020**: A Field vs distance view MUST plot direct, reverberant and total SPL from 0.5 m to the room's farthest point, mark r_c, and list the SPL at the four room corners.

**Physics (all values computed exactly by these laws)**

- **FR-021**: V = L·W·H. Net wall area = 2·(L + W)·H minus all door, door-gap and window areas. Ceiling area = floor area = L·W. S = total of all surface areas, openings and gaps included (S = 2·(L + W)·H + 2·L·W).
- **FR-022**: A = Σ S_i·α_i over walls (net), ceiling, floor, doors, door gaps and windows, plus seating and audience absorption (FR-004d: occupants × 0.45 m² + empty seats × the empty-seat value). ᾱ = A / S.
- **FR-023**: T60 = 0.161·V / A (Sabine).
- **FR-024**: τ = 4V / (A·c) with c = 343 m/s; the decay rate is 60/T60 dB/s, so reaching −60 dB takes exactly T60.
- **FR-025**: R = S·ᾱ / (1 − ᾱ).
- **FR-026**: L_p(r) = L_W + 10·log10( Q/(4πr²) + 4/R ).
- **FR-027**: r_c = sqrt( Q·R / (16π) ).
- **FR-028**: Distances are measured in the floor plane, with source and listener at the same height.

**Verification mode**

- **FR-029**: A Verification mode MUST list the lecture presets and, for each, show a table with the columns quantity / lecture printed value / Sada computed value / note. Each computed value is marked pass when it equals its golden value at the precision in User Story 5 (two decimals for A and T60 in Problem 1, one decimal for SPL in Problem 3).
- **FR-030**: Verification mode MUST include Lecture Problem 1 and Lecture Problem 3 exactly as given in User Story 5, including the printed lecture values and the discrepancy note for Problem 1. Problem 3 takes R directly as an input rather than deriving it from a room.
- **FR-030a**: The golden values in User Story 5 (A = 55.43 m², T60 = 0.26 s for Problem 1; 86.2 dB and 91.7 dB for Problem 3) MUST be checked by an automated test that fails if the computed values ever drift from them.

**Running**

- **FR-030b**: All interface text MUST be in English with a left-to-right layout. The product name MUST be shown as "Sada · صدى". The only other Arabic text allowed is the parenthesized terms in the wizard options (مدرج, مدرجات).
- **FR-031**: The whole product MUST start locally with one command and need no sign-in, account or stored data. Nothing persists between sessions except what the user saves as files themselves.

### Key Entities

- **Option catalog**: every wizard question with its options and fixed values (α, sizes, %, seat absorption, area per seat, target T60 band, L_W, Q).
- **Wizard answers**: one chosen option per question; the room is built from these plus any side-panel slider overrides.
- **Room**: room type, L, W, H; derived V, the area of each surface, S, target T60 band.
- **Surface element**: one of walls / ceiling / floor / door / door gap / window; area, α, absorption S·α.
- **Opening**: door or window; width, height, host wall, position along the wall (auto-placed, draggable). Each door may carry a gap element.
- **Seating & audience**: seating type (empty-seat absorption), seat count, occupants (0.45 m² each).
- **Source**: position in the floor plane, L_W, Q.
- **Room acoustics result**: A, ᾱ, T60, τ, R, r_c, verdict.
- **Listener point**: position; distance, SPL, direct and reverberant parts, inside/beyond r_c.
- **Voice clip**: dry signal (recorded, uploaded or test); a Current wet render and one Previous wet render, each with the room, source and listener state it was rendered for.
- **Verification preset**: name, source (lecture and page), inputs, and per quantity the lecture-printed value, the golden value, the precision and an optional discrepancy note.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Both lecture verification presets match every golden value at its stated precision (100% of rows pass), and every place where the lecture's printed value differs is explained in a note.
- **SC-002**: Any input change updates all metrics and visuals in under 1 second.
- **SC-003**: For a ~5 s clip, playable wet audio is ready within 3 seconds of choosing a new listener point or of the last input change.
- **SC-004**: A first-time user goes from opening the app to hearing their own voice at a chosen point in the room in under 3 minutes, without help.
- **SC-005**: Wet loudness differences between any two listener points match their computed SPL difference within ±1 dB.
- **SC-006**: In a live demo, a listener can tell a point near the source from the far corner by ear alone, and hear a material change (e.g. painted plaster walls → fabric acoustic panels) as a clear change in reverberation.

## Assumptions

- **Surface α values**: as listed in FR-002, single values at 500 Hz matching the lecture. The lecture's values (gypsum 0.05, wood / plywood 0.17, glass 0.18, tiles 0.81) take priority over any textbook alternative.
- **Golden values over printed values**: where the lecture's printed result contradicts its own stated inputs (Problem 1), the golden value is the one recomputed from the inputs. The printed value is shown only for reference.
- **Occupant absorption**: fixed at 0.45 m² Sabine per occupant (confirmed in Clarifications, the typical value at 500 Hz). It replaces that seat's empty-seat value, and it is added on top of floor absorption rather than replacing floor area.
- **Empty-seat absorption (per seat, 500 Hz)**: plastic / wooden chairs 0.02 m², wooden tiered benches 0.03 m² per seat place, upholstered seats 0.28 m², no fixed seating 0.
- **Area per seat by room type** (for the seat count): lecture room / classroom 1.5 m², amphitheater 0.8 m², meeting room 2.5 m², auditorium / theater 0.7 m², multi-purpose hall 1.0 m². With "No fixed seating", the same density gives the standing capacity.
- **Target T60 bands by room type** (500 Hz, confirmed in Clarifications): lecture room / classroom 0.4–0.6 s, meeting room 0.4–0.6 s, amphitheater 0.6–0.9 s, multi-purpose hall 0.8–1.2 s, auditorium / theater 0.9–1.3 s.
- **Default wizard answers**: Lecture room / classroom · Standard classroom 10×8×3.2 m · Ceramic tiles · Painted concrete / plaster ceiling · Painted plaster walls · No curtains · 1 wooden door · No gap · Several windows (15%) · Plastic / wooden chairs · Half full · Unamplified voice 70 dB · Standing Q = 2. This is a typical untreated classroom (53 seats, 26 occupants, A ≈ 20.0 m², T60 ≈ 2.06 s, "muddy"), so the demo can start from a bad room and show what treating it does.
- **Initial positions**: the source starts 1.5 m from the middle of one short wall. Doors go on the short wall opposite the source and windows on the long walls.
- **RIR interpretation**: the brief's "direct amplitude sqrt(Q/(4πr²)) and tail level sqrt(4/R)" is read as energies Q/(4πr²) and 4/R, so the rendered direct-to-reverberant energy ratio equals the one in the SPL formula.
- **Wet loudness reference**: a single fixed gain maps the formula's level onto playback level for every render; absolute playback loudness depends on the user's speakers and is not calibrated.
- **One room, one session**: there is no saving or loading of rooms; the user can re-enter inputs at any time via the side panel.
- **Stakeholder technical constraints** (carried to planning, not part of the behavior above): separate frontend and backend; all physics and audio processing in the backend (Python with NumPy/SciPy, FastAPI); frontend in React + TypeScript + Vite that only collects input, draws, records, plays and charts; UI built with the frontend-design skill to look like a polished engineering tool; runs locally with one command; no auth, no database.
- **Out of scope**: 3D, per-octave-band analysis, ray tracing / image-source methods, user accounts, saving projects.
