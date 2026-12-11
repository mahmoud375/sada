"""Worked solution for the current room, written in Lecture 6's style with numbers substituted."""
from __future__ import annotations

import math
from collections import Counter

from .models import ListenerReadout, OpeningKind, RoomSpec, SolutionStep, SurfaceElement

RHO0 = 1.21  # kg/m³, air at 20 °C (not given in the lecture)


def n(x: float, d: int = 4) -> str:
    """Format a number the way the lecture prints it: no trailing zeros."""
    s = f"{x:.{d}f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def _times(count: int, term: str) -> str:
    return f"{count} \\times {term}" if count > 1 else term


def absorption_latex(room: RoomSpec) -> tuple[str, str]:
    """(symbolic-with-numbers, evaluated) lines for A = Σ Sᵢαᵢ, ordered as in Example Problem 1."""
    L, W, H = room.length, room.width, room.height
    doors = Counter((o.height, o.width, o.alpha, o.gap_height) for o in room.openings if o.kind == OpeningKind.door)
    wins = Counter((o.width, o.height, o.alpha) for o in room.openings if o.kind == OpeningKind.window)

    minus, plus, vals = [], [], []
    for (h, w, a, g), c in doors.items():
        minus.append(_times(c, f"{n(h)}({n(w)})"))
    for (h, w, a, g), c in doors.items():
        if g > 0:
            minus.append(_times(c, f"({n(g)})({n(w)})"))
    for (w, h, a), c in wins.items():
        minus.append(_times(c, f"{n(w)}({n(h)})"))

    door_a = sum(c * h * w for (h, w, a, g), c in doors.items())
    gap_a = sum(c * g * w for (h, w, a, g), c in doors.items())
    win_a = sum(c * w * h for (w, h, a), c in wins.items())
    net = 2 * (L + W) * H - door_a - gap_a - win_a
    vals.append(f"{n(net, 3)} \\times {n(room.walls.alpha)}")

    for (h, w, a, g), c in doors.items():
        plus.append(_times(c, f"({n(h)})({n(w)})({n(a)})"))
        vals.append(n(c * h * w * a))
        if g > 0:
            plus.append(_times(c, f"({n(g)})({n(w)})(1)"))
            vals.append(n(c * g * w))
    for (w, h, a), c in wins.items():
        plus.append(_times(c, f"{n(w)}({n(h)})({n(a)})"))
        vals.append(n(c * w * h * a))
    plus.append(f"({n(W)})({n(L)})({n(room.floor.alpha)})")
    plus.append(f"({n(W)})({n(L)})({n(room.ceiling.alpha)})")
    vals += [n(L * W * room.floor.alpha), n(L * W * room.ceiling.alpha)]
    empty = room.seating.seats - room.occupants
    if empty > 0 and room.seating.empty_alpha > 0:
        plus.append(f"({empty})({n(room.seating.empty_alpha)})")
        vals.append(n(empty * room.seating.empty_alpha))
    if room.occupants > 0:
        plus.append(f"({room.occupants})(0.45)")
        vals.append(n(room.occupants * 0.45))

    bracket = f"2({n(L)} \\times {n(H)}) + 2({n(W)} \\times {n(H)})" + "".join(f" - {m}" for m in minus)
    terms = [f"[{bracket}] \\times {n(room.walls.alpha)}"] + plus
    rows = [" + ".join(terms[i:i + 3]) for i in range(0, len(terms), 3)]
    symbolic = "A = \\textstyle\\sum S_i\\alpha_i &= " + " \\\\ &\\quad + ".join(rows)
    return symbolic, " + ".join(vals)


def solution_steps(
    room: RoomSpec, breakdown: list[SurfaceElement], A: float, T: float, R: float, rc: float,
    readout: ListenerReadout | None,
) -> list[SolutionStep]:
    L, W, H = room.length, room.width, room.height
    V = L * W * H
    S = 2 * (L * W + L * H + W * H)
    am = A / S
    c = 343.0
    D = 1.087 * A * c / V
    tau = 4 * V / (A * c)
    Wp = 1e-12 * 10 ** (room.lw / 10)
    symbolic, evaluated = absorption_latex(room)
    lo, hi = room.t60_band
    from .physics import verdict
    vd = verdict(room, T)

    steps = [
        SolutionStep(id="volume", title="Room volume",
                     latex=f"V = L \\times W \\times H = {n(L)} \\times {n(W)} \\times {n(H)} = {n(V, 2)}\\ \\text{{m}}^3"),
        SolutionStep(id="surface", title="Total spatial area S (openings included)",
                     latex=f"S = 2(LW + LH + WH) = 2({n(L * W, 2)} + {n(L * H, 2)} + {n(W * H, 2)}) = {n(S, 2)}\\ \\text{{m}}^2"),
        SolutionStep(id="absorption", title="Absorption area", eq="11.3",
                     latex=f"\\begin{{aligned}} {symbolic} \\\\ &= {evaluated} \\\\ &= {A:.2f}\\ \\text{{m}}^2 \\end{{aligned}}",
                     note="The gap under each door is a complete absorber, α = 1."),
        SolutionStep(id="alpha_mean", title="Average absorption coefficient", eq="11.3",
                     latex=f"\\bar\\alpha = \\frac{{\\alpha_1S_1 + \\alpha_2S_2 + \\cdots + \\alpha_iS_i}}{{S_1 + S_2 + \\cdots + S_i}} = \\frac{{A}}{{S}} = \\frac{{{A:.2f}}}{{{n(S, 2)}}} = {am:.4f}"),
        SolutionStep(id="t60", title="Reverberation time (metric Sabine)", eq="11.14",
                     latex=f"T = \\frac{{0.161V}}{{A}} = \\frac{{0.161 \\times {n(L)} \\times {n(W)} \\times {n(H)}}}{{{A:.2f}}} = {T:.2f}\\ \\text{{s}}"),
        SolutionStep(id="decay", title="Decay rate and T = 60/D", eq="11.12–11.13",
                     latex=(f"D = \\frac{{1.087Ac}}{{V}} = \\frac{{1.087 \\times {A:.2f} \\times 343}}{{{n(V, 2)}}} = {D:.1f}\\ \\text{{dB/s}}, \\quad "
                            f"T = \\frac{{60}}{{D}} = \\frac{{55.2V}}{{Ac}} = {60 / D:.2f}\\ \\text{{s}}")),
        SolutionStep(id="tau", title="Time constant of growth and decay", eq="11.5–11.10",
                     latex=(f"\\tau = \\frac{{4V}}{{Ac}} = \\frac{{4 \\times {n(V, 2)}}}{{{A:.2f} \\times 343}} = {tau:.3f}\\ \\text{{s}}, \\quad "
                            f"I = \\frac{{W}}{{A}}\\left(1 - e^{{-(Ac/4V)t}}\\right),\\ \\frac{{I}}{{I_0}} = e^{{-(Ac/4V)t}}")),
        SolutionStep(id="steady", title="Steady state", eq="11.5–11.8",
                     latex=(f"W = 10^{{L_W/10}} \\times 10^{{-12}} = 10^{{{n(room.lw / 10, 2)}}} \\times 10^{{-12}} = {Wp:.3e}\\ \\text{{W}}, \\quad "
                            f"I_\\infty = \\frac{{W}}{{A}} = {Wp / A:.3e}\\ \\text{{W/m}}^2, \\quad "
                            f"E_\\infty = \\frac{{4W}}{{Ac}} = {4 * Wp / (A * c):.3e}\\ \\text{{J/m}}^3, \\quad "
                            f"p^2_\\infty = \\frac{{4W\\rho_0c}}{{A}} = {4 * Wp * RHO0 * c / A:.3e}\\ \\text{{Pa}}^2"),
                     note="ρ₀ = 1.21 kg/m³ (air at 20 °C) is assumed; the lecture does not give it."),
        SolutionStep(id="room_constant", title="Room constant",
                     latex=f"R = \\frac{{S\\bar\\alpha}}{{1 - \\bar\\alpha}} = \\frac{{{n(S, 2)} \\times {am:.4f}}}{{1 - {am:.4f}}} = {R:.2f}\\ \\text{{m}}^2"),
        SolutionStep(id="critical_distance", title="Critical distance (derived)",
                     latex=f"r_c = \\sqrt{{\\frac{{QR}}{{16\\pi}}}} = \\sqrt{{\\frac{{{n(room.q)} \\times {R:.2f}}}{{16\\pi}}}} = {rc:.2f}\\ \\text{{m}}",
                     note="Derived from Eq. 11.22 where Q/(4πr²) = 4/R; not printed in the lecture."),
        SolutionStep(id="verdict", title="Verdict",
                     latex=f"T = {T:.2f}\\ \\text{{s}}\\ \\text{{vs. target}}\\ {n(lo)}\\text{{–}}{n(hi)}\\ \\text{{s}} \\Rightarrow \\text{{{vd.label}}}",
                     note="Lecture: classrooms should have 0.4–0.6 s; many existing classrooms have 1 s or more."),
    ]
    if readout is not None:
        r = max(readout.distance, 0.5)
        if room.q == 2:
            latex = (f"L_p = L_W + 10\\log\\left(\\frac{{1}}{{2\\pi r^2}} + \\frac{{4}}{{R}}\\right) = "
                     f"{n(room.lw)} + 10\\log\\left[(2\\pi \\times {n(r, 2)}^2)^{{-1}} + 4/{R:.2f}\\right] = {readout.spl:.1f}\\ \\text{{dB}}")
            eq = "11.24"
        else:
            latex = (f"L_p = L_W + 10\\log\\left(\\frac{{Q}}{{4\\pi r^2}} + \\frac{{4}}{{R}}\\right) = "
                     f"{n(room.lw)} + 10\\log\\left[\\frac{{{n(room.q)}}}{{4\\pi \\times {n(r, 2)}^2}} + \\frac{{4}}{{{R:.2f}}}\\right] = {readout.spl:.1f}\\ \\text{{dB}}")
            eq = "11.23"
        note = (f"Listener at ({n(readout.point.x, 2)}, {n(readout.point.y, 2)}) m, r = {n(readout.distance, 2)} m"
                + (" (clamped to 0.5 m)" if readout.clamped else "")
                + f"; direct {readout.direct_db:.1f} dB, reverberant {readout.reverberant_db:.1f} dB, "
                + ("inside" if readout.inside_rc else "beyond") + " r_c.")
        steps.append(SolutionStep(id="listener", title="Sound pressure level at the listener", eq=eq, latex=latex, note=note))
    return steps


def problem3_steps(lw: float, q: float, R: float, r: float, lp: float) -> list[SolutionStep]:
    """Example Problem 3 in the lecture's notation (Eq. 11.24 when Q = 2)."""
    if q == 2:
        latex = (f"L_p = L_W + 10\\log\\left(\\frac{{1}}{{2\\pi r^2}} + \\frac{{4}}{{R}}\\right) = "
                 f"{n(lw)} + 10\\log\\left[(2\\pi \\times {n(r, 2)}^2\\ \\text{{m}}^2)^{{-1}} + 4/{n(R, 2)}\\ \\text{{m}}^2\\right] = {lp:.1f}\\ \\text{{dB(A)}}")
        eq = "11.24"
    else:
        latex = (f"L_p = L_W + 10\\log\\left(\\frac{{Q}}{{4\\pi r^2}} + \\frac{{4}}{{R}}\\right) = "
                 f"{n(lw)} + 10\\log\\left[\\frac{{{n(q)}}}{{4\\pi \\times {n(r, 2)}^2}} + \\frac{{4}}{{{n(R, 2)}}}\\right] = {lp:.1f}\\ \\text{{dB(A)}}")
        eq = "11.23"
    rc = math.sqrt(q * R / (16 * math.pi))
    return [
        SolutionStep(id="lp", title=f"Sound pressure level at r = {n(r, 2)} m", eq=eq, latex=latex),
        SolutionStep(id="critical_distance", title="Critical distance (derived)",
                     latex=f"r_c = \\sqrt{{\\frac{{QR}}{{16\\pi}}}} = \\sqrt{{\\frac{{{n(q)} \\times {n(R, 2)}}}{{16\\pi}}}} = {rc:.2f}\\ \\text{{m}}",
                     note="Not printed in the lecture."),
    ]
