"""Catalog loader and from_answers room builder (T015)."""
from __future__ import annotations

import json
import math
from functools import lru_cache
from pathlib import Path

from .models import Opening, OpeningKind, Point, RoomSpec, Seating, Surface, Wall

_CATALOG_PATH = Path(__file__).parent / "catalog.json"


@lru_cache(maxsize=1)
def load_catalog() -> dict:
    cat = json.loads(_CATALOG_PATH.read_text())
    for q in cat["questions"]:
        ids = [o["id"] for o in q["options"]]
        if len(ids) < 2 or q.get("default") not in ids:
            raise ValueError(f"Catalog question '{q['id']}' needs ≥ 2 options and a valid default")
        for o in q["options"]:
            a = o["value"].get("alpha")
            if a is not None and not 0.0 <= a <= 1.0:
                raise ValueError(f"Catalog α out of range: {q['id']}/{o['id']}")
    return cat


def _lookup(cat: dict, question_id: str, answer_id: str) -> dict:
    for q in cat["questions"]:
        if q["id"] == question_id:
            for opt in q["options"]:
                if opt["id"] == answer_id:
                    return opt["value"]
            raise ValueError(f"Unknown answer '{answer_id}' for question '{question_id}'")
    raise ValueError(f"Unknown question '{question_id}'")


def _layout_windows(L: float, W: float, H: float, wi: dict, alpha: float, label: str) -> list[Opening]:
    """Research R4: half the window area on S, half on N, n windows per wall, spaced evenly."""
    n = int(wi["per_wall"])
    if wi["fraction"] <= 0 or n == 0:
        return []
    area_per_wall = wi["fraction"] * 2 * (L + W) * H / 2
    h = min(1.5, H - 0.5)
    if area_per_wall / h > 0.9 * L:
        h = area_per_wall / (0.9 * L)
    if h > H - 0.1:
        need_h = area_per_wall / (0.9 * L) + 0.1
        raise ValueError(
            f"Windows no longer fit: {area_per_wall:.1f} m² per long wall needs a room "
            f"at least {need_h:.1f} m high or longer than {area_per_wall / (0.9 * (H - 0.1)):.1f} m."
        )
    w = area_per_wall / h / n
    gap = (L - n * w) / (n + 1)
    out: list[Opening] = []
    for wall in (Wall.S, Wall.N):
        for i in range(n):
            out.append(Opening(
                id=f"win_{wall.value}{i + 1}", kind=OpeningKind.window, label=label,
                width=w, height=h, alpha=alpha, wall=wall, offset=gap + i * (w + gap),
            ))
    return out


def from_answers(answers: dict[str, str], overrides: dict | None = None) -> RoomSpec:
    """Build a RoomSpec from the wizard answers with optional slider overrides."""
    cat = load_catalog()
    ov = overrides or {}
    known = {q["id"] for q in cat["questions"]}
    unknown = set(answers) - known
    if unknown:
        raise ValueError(f"Unknown question(s): {', '.join(sorted(unknown))}")
    v = {q["id"]: _lookup(cat, q["id"], answers.get(q["id"], q["default"])) for q in cat["questions"]}
    rt, sz, wi, cu, do, se = v["room_type"], v["size"], v["windows"], v["curtains"], v["doors"], v["seating"]

    L = float(ov.get("length", sz["length"]))
    W = float(ov.get("width", sz["width"]))
    H = float(ov.get("height", sz["height"]))

    seats = math.floor(L * W / rt["area_per_seat"])
    occupants = int(ov.get("occupants", round(seats * v["occupancy"]["fraction"])))
    if occupants > seats:
        raise ValueError(f"Occupants ({occupants}) exceed the room's capacity of {seats}.")

    door_w, door_h = cat["door"]["width"], cat["door"]["height"]
    gap_h = v["door_gap"]["height"]
    n_doors = do["count"]
    if door_h + gap_h > H:
        raise ValueError(f"Doors ({door_h + gap_h:.3f} m with gap) do not fit a {H} m high room.")
    if n_doors * door_w > W:
        raise ValueError(f"{n_doors} doors need a wall at least {n_doors * door_w:.1f} m wide.")
    openings = [
        Opening(
            id=f"door_{i + 1}", kind=OpeningKind.door, label=do["label"],
            width=door_w, height=door_h, alpha=do["alpha"], wall=Wall.E,
            offset=W * (i + 1) / (n_doors + 1) - door_w / 2, gap_height=gap_h,
        )
        for i in range(n_doors)
    ]
    curtained = cu["alpha"] is not None
    openings += _layout_windows(
        L, W, H, wi,
        alpha=cu["alpha"] if curtained else wi["alpha"],
        label=cu["label"] if curtained else "Glass window",
    )

    return RoomSpec(
        name=next(o["label"] for q in cat["questions"] if q["id"] == "size"
                  for o in q["options"] if o["id"] == answers.get("size", q["default"])),
        room_type=rt["room_type"],
        t60_band=(rt["t60_lo"], rt["t60_hi"]),
        length=L, width=W, height=H,
        walls=Surface(label=v["walls"]["label"], alpha=v["walls"]["alpha"]),
        ceiling=Surface(label=v["ceiling"]["label"], alpha=v["ceiling"]["alpha"]),
        floor=Surface(label=v["floor"]["label"], alpha=v["floor"]["alpha"]),
        openings=openings,
        seating=Seating(label=se["label"], seats=seats, empty_alpha=se["empty_alpha"]),
        occupants=occupants,
        lw=float(ov.get("lw", v["speaker"]["lw"])),
        q=v["source_position"]["q"],
        source=Point(x=min(1.5, L - 0.1), y=W / 2),
    )
