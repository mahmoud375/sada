# HTTP API Contract: Sada backend

Base URL: `http://localhost:8000/api` (the Vite dev server proxies `/api`). The API is JSON unless noted, and stateless (see research R1). Shapes refer to [data-model.md](../data-model.md).

All errors use `{ "detail": "<plain-language message>", "field": "<path or null>" }`:
- **400**: a file that can't be read, or a silent clip.
- **422**: invalid input, or a room with ᾱ ≥ 1.

---

## `GET /catalog`

Returns the option catalog as it is stored (data-model § Option catalog). The wizard is rendered entirely from this.

## `POST /rooms/from-answers`

```json
{ "answers": { "room_type": "lecture", "size": "standard_classroom", "...": "..." },
  "overrides": { "length": 12.0, "occupants": 30 } }
```
→ `200 RoomSpec`, with doors and windows auto-placed, seats counted and the source at its default position.
**422**: an unknown question or option id, an override outside its range, or openings that no longer fit (the `detail` names the smallest size that still fits).

## `POST /analyze`

```json
{ "room": RoomSpec, "listener": { "x": 7.5, "y": 2.0 } }   // listener optional
```
→ `200 Analysis` (data-model § Analysis). The source is `room.source`.
**422**: the source or listener is outside the room, an opening is invalid, or ᾱ ≥ 1.
Target time: under 200 ms.

## `POST /render`  (multipart/form-data)

| Part | Content |
|------|---------|
| `clip` | WAV file (any sample rate, mono or stereo, 8/16/24/32-bit or float) |
| `request` | JSON string `{ "room": RoomSpec, "listener": Point }` |

→ `200 audio/wav` (float32, 48 kHz, mono, dry ⊛ RIR × the fixed gain G, never normalized). Response headers:

| Header | Meaning |
|--------|---------|
| `X-Sada-Peak` | absolute peak of the wet signal (for the shared master gain) |
| `X-Sada-Rir-Seconds` | RIR length |
| `X-Sada-Trimmed` | `true` if the clip was cut to 30 s |
| `X-Sada-Readout` | ListenerReadout as compact JSON |

**400**: an unreadable or silent clip. **422**: same rules as `/analyze`.
Target time: under 1 s on the server for a 5 s clip.

## `GET /test-signal`

→ `200 audio/wav`: the built-in dry test signal (clicks and tone bursts, about 4 s, 48 kHz mono, research R7).

## `GET /verification`

→ `200 VerificationPreset[]`: rows are computed live by the same functions `/analyze` uses. `lecture6_ex1` includes `room` (a RoomSpec) so the frontend can offer "Open in workspace". `problem3` has no room.

## `GET /health`

→ `200 { "status": "ok" }`. `run.sh` uses it to wait for the backend.
