"""Lecture 6 verification presets, computed live with the same physics as /analyze (T043)."""
from __future__ import annotations

from .models import (
    Opening, OpeningKind, Point, RoomSpec, Row, Seating, SolutionStep, Surface,
    VerificationPreset, Wall,
)
from .physics import analyze, elements, spl
from .solution import problem3_steps

P1_NOTE = (
    "The lecture's printed A = 32.70 m² does not equal the sum of its own terms (55.43 m²). "
    "Its printed T = 0.82 s also does not follow from its own formula, since 0.161 × 89.6 / 32.70 = 0.44 s, "
    "which is the figure in the text below it. Sada computes from the stated inputs, giving A = 55.43 m² and T60 = 0.26 s."
)

P3 = {"lw": 108.0, "q": 2.0, "R": 725.0}


def lecture6_room() -> RoomSpec:
    """Lecture 6, Example Problem 1: 8 × 4 × 2.8 m, gypsum walls, floor and ceiling α = 0.81."""
    return RoomSpec(
        name="Lecture 6 Ex. 1", room_type="preset", t60_band=(0.4, 0.6),
        length=8.0, width=4.0, height=2.8,
        walls=Surface(label="Gypsum board", alpha=0.05),
        ceiling=Surface(label="Ceiling (α 0.81)", alpha=0.81),
        floor=Surface(label="Floor (α 0.81)", alpha=0.81),
        openings=[
            Opening(id="door_1", kind=OpeningKind.door, label="Plywood door", width=0.6, height=2.2,
                    alpha=0.17, wall=Wall.E, offset=1.7, gap_height=0.015),
            Opening(id="win_S1", kind=OpeningKind.window, label="Glass window", width=1.0, height=0.5,
                    alpha=0.18, wall=Wall.S, offset=3.5),
        ],
        seating=Seating(label="None", seats=0, empty_alpha=0.0),
        occupants=0, lw=70.0, q=2.0, source=Point(x=1.5, y=2.0),
    )


def _row(quantity: str, unit: str, golden: float, computed: float, precision: int,
         printed: float | None = None, note: str | None = None) -> Row:
    return Row(quantity=quantity, unit=unit, printed=printed, golden=golden, computed=computed,
               precision=precision, note=note,
               **{"pass": round(computed, precision) == round(golden, precision)})


def lecture6_ex1() -> VerificationPreset:
    room = lecture6_room()
    a = analyze(room)
    el = {e.element: e for e in elements(room)}
    rows = [
        _row("V", "m³", 89.6, a.volume, 1, printed=89.6),
        _row("Net gypsum wall area", "m²", 65.371, el["walls"].area, 3),
        _row("Net wall absorption", "m² Sabine", 3.269, el["walls"].absorption, 3),
        _row("Door area", "m²", 1.32, el["door_1"].area, 2),
        _row("Door absorption", "m² Sabine", 0.224, el["door_1"].absorption, 3),
        _row("Door gap area → absorption (α = 1)", "m² Sabine", 0.009, el["gap_door_1"].absorption, 3),
        _row("Window area", "m²", 0.5, el["windows"].area, 1),
        _row("Window absorption", "m² Sabine", 0.090, el["windows"].absorption, 3),
        _row("Floor + ceiling absorption", "m² Sabine", 51.84, el["floor"].absorption + el["ceiling"].absorption, 2),
        _row("Total absorption A", "m²", 55.43, a.absorption_total, 2, printed=32.70,
             note="Printed total ≠ sum of its own terms."),
        _row("T60", "s", 0.26, a.t60, 2, printed=0.82,
             note="Text below says 0.44 s = 0.161 × 89.6 / 32.7."),
    ]
    return VerificationPreset(
        id="lecture6_ex1", title="Example Problem 1: Reverberation prediction",
        source="Lecture 6, Example Problem 1, p. 15", rows=rows, room=room, note=P1_NOTE,
        solution=a.solution,
    )


def problem3() -> VerificationPreset:
    rows = [
        _row(f"L_p at {r:g} m", "dB(A)", golden, spl(P3["lw"], P3["q"], P3["R"], r), 1, printed=golden)
        for r, golden in ((12.0, 86.2), (3.0, 91.7))
    ]
    steps: list[SolutionStep] = []
    for r in (12.0, 3.0):
        for s in problem3_steps(P3["lw"], P3["q"], P3["R"], r, spl(P3["lw"], P3["q"], P3["R"], r)):
            if s.id == "lp" or r == 12.0:
                steps.append(s.model_copy(update={"id": f"{s.id}_{r:g}"}))
    return VerificationPreset(
        id="problem3", title="Example Problem 3: Direct + reverberant field",
        source="Lecture 6, Example Problem 3 (Eq. 11.24, source on a hard floor)", rows=rows,
        note="R = 725 m², Q = 2, L_W = 108 dB(A). Lecture and Sada agree.", solution=steps,
        params=P3,
    )


def presets() -> list[VerificationPreset]:
    return [lecture6_ex1(), problem3()]
