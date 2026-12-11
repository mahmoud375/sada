"""Golden and formula tests for physics.py (T008)."""
import math
import pytest

from sada.models import (
    RoomSpec, Surface, Opening, OpeningKind, Wall, Point, Seating,
)
from sada.physics import (
    volume, surface_total, elements, absorption_total, t60, tau,
    room_constant, critical_distance, spl,
)


def _lecture6_room() -> RoomSpec:
    """Lecture 6 Example 1: 8×4×2.8 m — the golden-value fixture."""
    return RoomSpec(
        name="Lecture 6 Ex. 1",
        room_type="preset",
        t60_band=(0.4, 0.6),
        length=8.0, width=4.0, height=2.8,
        walls=Surface(label="Gypsum", alpha=0.05),
        ceiling=Surface(label="Floor/ceiling α=0.81", alpha=0.81),
        floor=Surface(label="Floor/ceiling α=0.81", alpha=0.81),
        openings=[
            Opening(
                id="d1", kind=OpeningKind.door, label="Plywood door",
                width=0.6, height=2.2, alpha=0.17,
                wall=Wall.E, offset=1.7, gap_height=0.015,
            ),
            Opening(
                id="w1", kind=OpeningKind.window, label="Glass window",
                width=1.0, height=0.5, alpha=0.18,
                wall=Wall.S, offset=3.5, gap_height=0.0,
            ),
        ],
        seating=Seating(label="None", seats=0, empty_alpha=0.0),
        occupants=0,
        lw=90.0, q=2.0,
        source=Point(x=1.5, y=2.0),
    )


# ── Golden values ────────────────────────────────────────────────────────────

def test_golden_surface_total():
    # S = 2(LW + LH + WH) = 2*(32 + 22.4 + 11.2) = 2*65.6 = 131.2 m²
    assert round(surface_total(_lecture6_room()), 1) == 131.2


def test_golden_alpha_mean():
    room = _lecture6_room()
    am = absorption_total(room) / surface_total(room)
    assert am == pytest.approx(0.4225, abs=0.0005)


def test_golden_room_constant():
    # R = S·ᾱ/(1−ᾱ) ≈ 95.98 m²
    assert room_constant(_lecture6_room()) == pytest.approx(95.98, abs=0.1)


def test_golden_volume():
    assert round(volume(_lecture6_room()), 1) == 89.6


def test_golden_net_wall_area():
    room = _lecture6_room()
    wall_elem = next(e for e in elements(room) if e.element == "walls")
    assert round(wall_elem.area, 3) == 65.371


def test_golden_absorption_total():
    assert round(absorption_total(_lecture6_room()), 2) == 55.43


def test_golden_t60():
    assert round(t60(_lecture6_room()), 2) == 0.26


def test_golden_problem3_12m():
    # R=725, Q=2, L_W=108 → 86.2 dB @ 12 m
    assert round(spl(108.0, 2.0, 725.0, 12.0), 1) == 86.2


def test_golden_problem3_3m():
    # R=725, Q=2, L_W=108 → 91.7 dB @ 3 m
    assert round(spl(108.0, 2.0, 725.0, 3.0), 1) == 91.7


# ── Formula identities ────────────────────────────────────────────────────────

def test_tau_identity():
    """τ · c · A = 4V must hold exactly."""
    room = _lecture6_room()
    V = volume(room)
    A = absorption_total(room)
    t = tau(room)
    assert abs(t * 343.0 * A - 4 * V) < 1e-9


def test_critical_distance_identity():
    """Q / (4π r_c²) = 4/R must hold."""
    room = _lecture6_room()
    R = room_constant(room)
    rc = critical_distance(room)
    Q = room.q
    lhs = Q / (4 * math.pi * rc * rc)
    rhs = 4.0 / R
    assert abs(lhs - rhs) < 1e-9


# ── Validation ────────────────────────────────────────────────────────────────

def test_alpha_ge_1_raises():
    """ᾱ ≥ 1 must raise ValueError."""
    room = RoomSpec(
        name="Over-absorbed",
        room_type="test",
        t60_band=(0.4, 0.6),
        length=4.0, width=4.0, height=3.0,
        walls=Surface(label="Perfect absorber", alpha=1.0),
        ceiling=Surface(label="Perfect absorber", alpha=1.0),
        floor=Surface(label="Perfect absorber", alpha=1.0),
        openings=[],
        seating=Seating(label="None", seats=0, empty_alpha=0.0),
        occupants=0,
        lw=90.0, q=2.0,
        source=Point(x=2.0, y=2.0),
    )
    with pytest.raises(ValueError, match="ᾱ"):
        t60(room)


# ── Heatmap (T023) ────────────────────────────────────────────────────────────

import time

from sada.catalog import from_answers, load_catalog
from sada.physics import analyze, heatmap
from sada.verification import lecture6_room

DEFAULTS = {q["id"]: q["default"] for q in load_catalog()["questions"]}
SIZES = [o["id"] for q in load_catalog()["questions"] if q["id"] == "size" for o in q["options"]]


@pytest.mark.parametrize("size", SIZES)
def test_heatmap_at_least_2500_cells(size):
    room = from_answers({**DEFAULTS, "size": size})
    hm = heatmap(room, room_constant(room))
    assert hm.nx * hm.ny >= 2500 and len(hm.values) == hm.nx * hm.ny


def test_heatmap_cell_equals_spl_at_centre():
    room = from_answers(DEFAULTS)
    R = room_constant(room)
    hm = heatmap(room, R)
    ix, iy = 17, 9
    x, y = (ix + 0.5) * hm.dx, (iy + 0.5) * hm.dy
    r = math.hypot(x - room.source.x, y - room.source.y)
    assert hm.values[iy * hm.nx + ix] == round(spl(room.lw, room.q, R, r), 1)


def test_heatmap_source_cell_uses_clamp():
    room = from_answers(DEFAULTS)
    R = room_constant(room)
    hm = heatmap(room, R)
    ix, iy = int(room.source.x / hm.dx), int(room.source.y / hm.dy)
    assert hm.values[iy * hm.nx + ix] == round(spl(room.lw, room.q, R, 0.5), 1)
    assert hm.max == round(spl(room.lw, room.q, R, 0.5), 1)


def test_analyze_auditorium_under_200ms():
    room = from_answers({**DEFAULTS, "size": "auditorium_size", "room_type": "auditorium"})
    analyze(room)
    t0 = time.perf_counter()
    analyze(room)
    assert time.perf_counter() - t0 < 0.2


# ── Analysis views (T036) ─────────────────────────────────────────────────────

def test_breakdown_shares_sum_to_one_and_treat_first():
    room = from_answers({**DEFAULTS, "door_gap": "gap_1_5cm"})
    a = analyze(room)
    assert sum(e.share for e in a.breakdown) == pytest.approx(1.0, abs=1e-9)
    treatable = [e for e in a.breakdown if e.treatable]
    assert a.treat_first == max(treatable, key=lambda e: e.area * (1 - e.alpha)).element
    assert a.treat_first not in ("empty_seats", "occupants")
    assert {"empty_seats", "occupants"} <= {e.element for e in a.breakdown if not e.treatable}


def test_growth_decay_reaches_minus_60_at_t60():
    a = analyze(from_answers(DEFAULTS))
    gd = a.growth_decay
    decay = [p for p in gd.level if p["t"] > gd.t_stop]
    first = next(p for p in decay if p["db"] <= -60)
    assert first["t"] - gd.t_stop == pytest.approx(a.t60, abs=0.01)
    slope = (decay[10]["db"] - decay[0]["db"]) / (decay[10]["t"] - decay[0]["t"])
    assert slope == pytest.approx(-60 / a.t60, rel=1e-9)
    growth_end = [p for p in gd.intensity if p["t"] <= gd.t_stop][-1]
    assert growth_end["i"] == pytest.approx(gd.steady, rel=0.01)
    assert gd.steady == pytest.approx(1e-12 * 10 ** (70 / 10) / a.absorption_total)
    assert len(gd.level) == 400


def test_field_curve_crosses_at_rc():
    a = analyze(from_answers(DEFAULTS))
    fc = a.field_curve
    assert len(fc) == 200 and fc[0].r == pytest.approx(0.5)
    i = next(k for k, p in enumerate(fc) if p.direct < p.reverberant)
    assert fc[i - 1].r <= a.critical_distance <= fc[i].r


def test_corners_four_entries():
    assert len(analyze(from_answers(DEFAULTS)).corners) == 4


def test_lecture6_preset_golden_via_analyze():
    a = analyze(lecture6_room())
    assert round(a.absorption_total, 2) == 55.43 and round(a.t60, 2) == 0.26
