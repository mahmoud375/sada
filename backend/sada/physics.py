"""Acoustic physics, following Lecture 6 (Dr. Basant Samir) and FR-021–FR-028.

Notation matches the lecture: A = Σ Sᵢαᵢ, ᾱ = A/S (11.3), τ = 4V/(Ac),
D = 1.087Ac/V (11.12), T = 0.161V/A (11.14), I = W[Q/(4πr²) + 4/R] (11.22).
"""
from __future__ import annotations

import math

import numpy as np

from .models import (
    Analysis, CornerSPL, FieldPoint, GrowthDecay, HeatmapData, ListenerReadout,
    OpeningKind, Point, RoomSpec, SurfaceElement, Verdict, Wall,
)

C = 343.0          # speed of sound, m/s (lecture, Eq. 11.14)
R_MIN = 0.5        # distance clamp near the source, m
OCCUPANT_ALPHA = 0.45


def volume(room: RoomSpec) -> float:
    return room.length * room.width * room.height


def surface_total(room: RoomSpec) -> float:
    L, W, H = room.length, room.width, room.height
    return 2 * (L + W) * H + 2 * L * W


def wall_length(room: RoomSpec, wall: Wall) -> float:
    return room.length if wall in (Wall.S, Wall.N) else room.width


def validate_openings(room: RoomSpec) -> None:
    """Each opening fits its wall, openings on one wall do not overlap, and all fit below H."""
    by_wall: dict[Wall, list] = {}
    for o in room.openings:
        wl = wall_length(room, o.wall)
        if o.offset < -1e-9 or o.offset + o.width > wl + 1e-9:
            raise ValueError(f"{o.label} ({o.width:.2f} m wide) does not fit on wall {o.wall.value} ({wl:.2f} m).")
        if o.height + o.gap_height > room.height + 1e-9:
            raise ValueError(f"{o.label} is taller than the room ({room.height} m).")
        by_wall.setdefault(o.wall, []).append(o)
    for wall, ops in by_wall.items():
        ops.sort(key=lambda o: o.offset)
        for a, b in zip(ops, ops[1:]):
            if a.offset + a.width > b.offset + 1e-9:
                raise ValueError(f"{a.label} and {b.label} overlap on wall {wall.value}.")
    gross = 2 * (room.length + room.width) * room.height
    if sum(o.width * (o.height + o.gap_height) for o in room.openings) >= gross:
        raise ValueError("Openings cover the whole wall area.")


def opening_areas(room: RoomSpec) -> tuple[float, float, float]:
    """(door area, door-gap area, window area) in m²."""
    doors = [o for o in room.openings if o.kind == OpeningKind.door]
    return (
        sum(o.width * o.height for o in doors),
        sum(o.width * o.gap_height for o in doors),
        sum(o.width * o.height for o in room.openings if o.kind == OpeningKind.window),
    )


def elements(room: RoomSpec) -> list[SurfaceElement]:
    """Every absorbing element (FR-019, FR-022), shares filled in once A is known."""
    L, W, H = room.length, room.width, room.height
    door_a, gap_a, win_a = opening_areas(room)
    net_walls = 2 * (L + W) * H - door_a - gap_a - win_a
    result: list[SurfaceElement] = []

    def add(element: str, label: str, area: float, alpha: float, treatable: bool) -> None:
        result.append(SurfaceElement(
            element=element, label=label, area=area, alpha=alpha, absorption=area * alpha,
            reflected=area * (1.0 - alpha), treatable=treatable,
        ))

    add("walls", room.walls.label, net_walls, room.walls.alpha, True)
    add("ceiling", room.ceiling.label, L * W, room.ceiling.alpha, True)
    add("floor", room.floor.label, L * W, room.floor.alpha, True)
    for o in room.openings:
        if o.kind == OpeningKind.door:
            add(o.id, o.label, o.width * o.height, o.alpha, True)
            if o.gap_height > 0:
                add(f"gap_{o.id}", "Door gap", o.width * o.gap_height, 1.0, True)
    windows = [o for o in room.openings if o.kind == OpeningKind.window]
    if windows:
        add("windows", windows[0].label, win_a, sum(w.alpha * w.width * w.height for w in windows) / win_a, True)
    empty = room.seating.seats - room.occupants
    if empty > 0 and room.seating.empty_alpha > 0:
        add("empty_seats", f"Empty seats ({room.seating.label})", float(empty), room.seating.empty_alpha, False)
    if room.occupants > 0:
        add("occupants", "Occupants", float(room.occupants), OCCUPANT_ALPHA, False)

    A = sum(e.absorption for e in result)
    for e in result:
        e.share = e.absorption / A if A > 0 else 0.0
    return result


def absorption_total(room: RoomSpec) -> float:
    return sum(e.absorption for e in elements(room))


def _alpha_mean_and_A(room: RoomSpec) -> tuple[float, float]:
    elems = elements(room)
    A = sum(e.absorption for e in elems)
    am = A / surface_total(room)
    if am >= 1.0:
        top = sorted(elems, key=lambda e: e.absorption, reverse=True)[:3]
        raise ValueError(
            f"ᾱ = {am:.3f} ≥ 1 — the room is over-absorbed and Sabine's equation no longer applies. "
            f"Largest contributors: {', '.join(f'{e.label} ({e.absorption:.2f} m²)' for e in top)}"
        )
    if A <= 0:
        raise ValueError("Total absorption A is zero — T60 would be infinite.")
    return am, A


def t60(room: RoomSpec) -> float:
    return 0.161 * volume(room) / _alpha_mean_and_A(room)[1]


def tau(room: RoomSpec) -> float:
    return 4.0 * volume(room) / (_alpha_mean_and_A(room)[1] * C)


def decay_rate(room: RoomSpec) -> float:
    return 60.0 / t60(room)


def room_constant(room: RoomSpec) -> float:
    am, _ = _alpha_mean_and_A(room)
    return surface_total(room) * am / (1.0 - am)


def critical_distance(room: RoomSpec) -> float:
    return math.sqrt(room.q * room_constant(room) / (16.0 * math.pi))


def spl(lw: float, q: float, r_const: float, r: float) -> float:
    """Eq. 11.23: Lp = Lw + 10 log(Q/(4πr²) + 4/R), r clamped to ≥ 0.5 m."""
    r = max(r, R_MIN)
    return lw + 10.0 * math.log10(q / (4.0 * math.pi * r * r) + 4.0 / r_const)


def field_point(lw: float, q: float, R: float, r: float) -> FieldPoint:
    r_eff = max(r, R_MIN)
    d = q / (4 * math.pi * r_eff * r_eff)
    rv = 4.0 / R
    return FieldPoint(
        r=r, direct=lw + 10 * math.log10(d), reverberant=lw + 10 * math.log10(rv),
        total=lw + 10 * math.log10(d + rv),
    )


def field_curve(lw: float, q: float, R: float, r_max: float, n: int = 200) -> list[FieldPoint]:
    """n log-spaced points from 0.5 m to r_max."""
    return [field_point(lw, q, R, float(r)) for r in np.geomspace(R_MIN, max(r_max, R_MIN * 1.01), n)]


def verdict(room: RoomSpec, t: float) -> Verdict:
    """Research R10."""
    from .catalog import load_catalog
    lo, hi = room.t60_band
    key = "ideal" if lo <= t <= hi else "dry" if t < lo else "live" if t <= hi + 0.4 else "muddy"
    v = load_catalog()["verdicts"][key]
    return Verdict(key=key, label=v["label"], tone=v["tone"], band=(lo, hi))


def _inside(room: RoomSpec, p: Point, what: str) -> None:
    if not (0 <= p.x <= room.length and 0 <= p.y <= room.width):
        raise ValueError(f"The {what} ({p.x:.2f}, {p.y:.2f}) is outside the room [0, {room.length}] × [0, {room.width}].")


def validate_source(room: RoomSpec) -> None:
    _inside(room, room.source, "source")


def heatmap(room: RoomSpec, R: float) -> HeatmapData:
    """Research R9: Δ = √(LW/2500) grid, SPL at each cell centre via broadcasting."""
    L, W = room.length, room.width
    d = math.sqrt(L * W / 2500.0)
    nx, ny = math.ceil(L / d), math.ceil(W / d)
    dx, dy = L / nx, W / ny
    xs = (np.arange(nx) + 0.5) * dx
    ys = (np.arange(ny) + 0.5) * dy
    r2 = np.maximum((xs[None, :] - room.source.x) ** 2 + (ys[:, None] - room.source.y) ** 2, R_MIN ** 2)
    vals = np.round(room.lw + 10 * np.log10(room.q / (4 * np.pi * r2) + 4.0 / R), 1)
    return HeatmapData(nx=nx, ny=ny, dx=dx, dy=dy, values=vals.ravel().tolist(),
                       min=float(vals.min()), max=float(vals.max()))


def growth_decay(room: RoomSpec, A: float, T: float, tau_: float) -> GrowthDecay:
    """Research R9: 200 points of growth (Eq. 11.6) over 5τ, then 200 of decay (Eq. 11.11) over 1.2·T60."""
    W_watts = 1e-12 * 10 ** (room.lw / 10)
    steady = W_watts / A
    t_stop = 5 * tau_
    D = 60.0 / T
    intensity, level = [], []
    for t in np.linspace(0, t_stop, 200):
        g = 1 - math.exp(-t / tau_)
        intensity.append({"t": float(t), "i": steady * g})
        level.append({"t": float(t), "db": max(10 * math.log10(g), -80.0) if g > 0 else -80.0})
    for td in np.linspace(0, 1.2 * T, 201)[1:]:
        intensity.append({"t": float(t_stop + td), "i": steady * math.exp(-td / tau_)})
        level.append({"t": float(t_stop + td), "db": -D * td})
    return GrowthDecay(intensity=intensity, level=level, steady=steady, t_stop=t_stop)


def listener_readout(room: RoomSpec, p: Point, R: float, rc: float) -> ListenerReadout:
    _inside(room, p, "listener")
    dist = math.hypot(p.x - room.source.x, p.y - room.source.y)
    fp = field_point(room.lw, room.q, R, dist)
    d_lin, r_lin = 10 ** (fp.direct / 10), 10 ** (fp.reverberant / 10)
    return ListenerReadout(
        point=p, distance=round(dist, 3), clamped=dist < R_MIN, spl=round(fp.total, 1),
        direct_db=round(fp.direct, 1), reverberant_db=round(fp.reverberant, 1),
        direct_share=round(d_lin / (d_lin + r_lin), 4), inside_rc=max(dist, R_MIN) <= rc,
    )


def analyze(room: RoomSpec, listener: Point | None = None) -> Analysis:
    from .solution import solution_steps

    validate_source(room)
    validate_openings(room)
    am, A = _alpha_mean_and_A(room)
    V, S = volume(room), surface_total(room)
    T = 0.161 * V / A
    tau_ = 4.0 * V / (A * C)
    R = S * am / (1.0 - am)
    rc = math.sqrt(room.q * R / (16.0 * math.pi))
    breakdown = elements(room)
    treatable = [e for e in breakdown if e.treatable]
    treat_first = max(treatable, key=lambda e: e.reflected).element
    corners = [
        CornerSPL(x=x, y=y, spl=round(spl(room.lw, room.q, R, math.hypot(x - room.source.x, y - room.source.y)), 1))
        for x, y in [(0, 0), (room.length, 0), (0, room.width), (room.length, room.width)]
    ]
    r_far = max(math.hypot(c.x - room.source.x, c.y - room.source.y) for c in corners)
    readout = listener_readout(room, listener, R, rc) if listener is not None else None

    return Analysis(
        volume=V, surface_total=S, absorption_total=A, alpha_mean=am, t60=T, tau=tau_,
        decay_rate=60.0 / T, room_constant=R, critical_distance=rc, verdict=verdict(room, T),
        breakdown=breakdown, treat_first=treat_first, heatmap=heatmap(room, R), corners=corners,
        field_curve=field_curve(room.lw, room.q, R, r_far),
        growth_decay=growth_decay(room, A, T, tau_), listener=readout,
        solution=solution_steps(room, breakdown, A, T, R, rc, readout),
    )
