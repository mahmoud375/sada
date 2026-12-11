"""Verify catalog.json option ids and values exactly match spec FR-002."""
import pytest
from sada.catalog import load_catalog

# Spec FR-002: exact option ids → required value fields
SPEC = {
    "room_type": {
        "lecture":       {"t60_lo": 0.4, "t60_hi": 0.6, "area_per_seat": 1.5},
        "amphitheater":  {"t60_lo": 0.6, "t60_hi": 0.9, "area_per_seat": 0.8},
        "meeting":       {"t60_lo": 0.4, "t60_hi": 0.6, "area_per_seat": 2.5},
        "auditorium":    {"t60_lo": 0.9, "t60_hi": 1.3, "area_per_seat": 0.7},
        "multi_purpose": {"t60_lo": 0.8, "t60_hi": 1.2, "area_per_seat": 1.0},
    },
    "size": {
        "small_classroom":    {"length": 8,  "width": 6,  "height": 3.0},
        "standard_classroom": {"length": 10, "width": 8,  "height": 3.2},
        "lecture_hall":       {"length": 15, "width": 12, "height": 4.0},
        "large_amphitheater": {"length": 25, "width": 20, "height": 6.0},
        "auditorium_size":    {"length": 35, "width": 25, "height": 10.0},
        "lecture6_example":   {"length": 8,  "width": 4,  "height": 2.8},
    },
    "floor": {
        "ceramic_tiles":   {"alpha": 0.01},
        "marble_terrazzo": {"alpha": 0.01},
        "bare_concrete":   {"alpha": 0.02},
        "vinyl_linoleum":  {"alpha": 0.03},
        "wood_parquet":    {"alpha": 0.10},
        "thin_carpet":     {"alpha": 0.14},
        "thick_carpet":    {"alpha": 0.57},
    },
    "ceiling": {
        "painted_concrete": {"alpha": 0.02},
        "gypsum":           {"alpha": 0.05},
        "wood_panels":      {"alpha": 0.10},
        "acoustic_tiles":   {"alpha": 0.81},
    },
    "walls": {
        "painted_plaster": {"alpha": 0.02},
        "painted_brick":   {"alpha": 0.02},
        "ceramic_tiles":   {"alpha": 0.01},
        "gypsum":          {"alpha": 0.05},
        "wood_paneling":   {"alpha": 0.17},
        "fabric_panels":   {"alpha": 0.80},
    },
    "curtains": {
        "none":           {"alpha": None},
        "light_curtains": {"alpha": 0.15},
        "heavy_drapes":   {"alpha": 0.55},
    },
    "doors": {
        "one_wooden": {"count": 1, "alpha": 0.17},
        "two_wooden": {"count": 2, "alpha": 0.17},
        "one_glass":  {"count": 1, "alpha": 0.18},
        "one_metal":  {"count": 1, "alpha": 0.02},
    },
    "door_gap": {
        "none":      {"height": 0.0},
        "gap_1_5cm": {"height": 0.015},
    },
    "windows": {
        "no_windows":        {"fraction": 0.0,  "per_wall": 0, "alpha": 0.18},
        "few_small_windows": {"fraction": 0.05, "per_wall": 2, "alpha": 0.18},
        "several_windows":   {"fraction": 0.15, "per_wall": 3, "alpha": 0.18},
        "large_glass_walls": {"fraction": 0.30, "per_wall": 1, "alpha": 0.18},
    },
    "seating": {
        "no_fixed_seating":     {"empty_alpha": 0.0},
        "plastic_wooden_chairs":{"empty_alpha": 0.02},
        "wooden_tiered_benches":{"empty_alpha": 0.03},
        "upholstered_seats":    {"empty_alpha": 0.28},
    },
    "occupancy": {
        "empty":   {"fraction": 0.0},
        "quarter": {"fraction": 0.25},
        "half":    {"fraction": 0.5},
        "full":    {"fraction": 1.0},
    },
    "speaker": {
        "unamplified_voice": {"lw": 70.0},
        "mic_speakers":      {"lw": 90.0},
        "loud_pa":           {"lw": 108.0},
    },
    "source_position": {
        "standing": {"q": 2.0},
        "elevated": {"q": 1.0},
    },
}


@pytest.fixture(scope="module")
def cat():
    return load_catalog()


@pytest.fixture(scope="module")
def opt_map(cat):
    """Map question_id -> {option_id -> value dict}."""
    return {
        q["id"]: {o["id"]: o["value"] for o in q["options"]}
        for q in cat["questions"]
    }


@pytest.mark.parametrize("qid,spec_opts", SPEC.items())
def test_option_ids_exact(opt_map, qid, spec_opts):
    """Catalog must have exactly the spec option ids for each question."""
    assert set(opt_map[qid].keys()) == set(spec_opts.keys()), (
        f"[{qid}] mismatch — extra: {set(opt_map[qid]) - set(spec_opts)}, "
        f"missing: {set(spec_opts) - set(opt_map[qid])}"
    )


@pytest.mark.parametrize("qid,spec_opts", SPEC.items())
def test_option_values(opt_map, qid, spec_opts):
    """Each catalog option value must match the spec for its checked fields."""
    for opt_id, expected in spec_opts.items():
        actual = opt_map[qid][opt_id]
        for field, want in expected.items():
            got = actual[field]
            assert (got is None and want is None) or got == pytest.approx(want, abs=1e-9), (
                f"[{qid}/{opt_id}] {field}: got {got}, want {want}"
            )


def test_lecture_fixed_values(opt_map):
    """FR-004: gypsum=0.05, wood/plywood=0.17, glass=0.18, acoustic tiles=0.81."""
    assert opt_map["walls"]["gypsum"]["alpha"] == pytest.approx(0.05)
    assert opt_map["walls"]["wood_paneling"]["alpha"] == pytest.approx(0.17)
    assert opt_map["windows"]["no_windows"]["alpha"] == pytest.approx(0.18)
    assert opt_map["ceiling"]["acoustic_tiles"]["alpha"] == pytest.approx(0.81)


def test_fabric_panels_present(opt_map):
    """The fabric acoustic panels option (α=0.80) must exist in walls."""
    assert "fabric_panels" in opt_map["walls"]
    assert opt_map["walls"]["fabric_panels"]["alpha"] == pytest.approx(0.80)


def test_catalog_top_level_fields(cat):
    """Catalog must have occupant_absorption, door dimensions, gap_alpha."""
    assert cat["occupant_absorption"] == pytest.approx(0.45)
    assert cat["door"]["width"] == pytest.approx(0.9)
    assert cat["door"]["height"] == pytest.approx(2.2)
    assert cat["gap_alpha"] == pytest.approx(1.0)


# FR-002 order (7a doors, 7b door gap) and the spec Assumptions defaults.
SPEC_ORDER = ["room_type", "size", "floor", "ceiling", "walls", "curtains", "doors", "door_gap",
              "windows", "seating", "occupancy", "speaker", "source_position"]
SPEC_DEFAULTS = {
    "room_type": "lecture", "size": "standard_classroom", "floor": "ceramic_tiles",
    "ceiling": "painted_concrete", "walls": "painted_plaster", "curtains": "none",
    "doors": "one_wooden", "door_gap": "none", "windows": "several_windows",
    "seating": "plastic_wooden_chairs", "occupancy": "half", "speaker": "unamplified_voice",
    "source_position": "standing",
}


def test_question_order_matches_fr002(cat):
    assert [q["id"] for q in cat["questions"]] == SPEC_ORDER


def test_defaults_match_assumptions(cat):
    assert {q["id"]: q["default"] for q in cat["questions"]} == SPEC_DEFAULTS


def test_spec_covers_every_question():
    assert set(SPEC) == set(SPEC_ORDER)


def test_default_room_is_untreated_classroom():
    """Spec Assumptions: 53 seats, 26 occupants, A ≈ 20.0 m², T60 ≈ 2.06 s, muddy."""
    from sada.catalog import from_answers
    from sada.physics import analyze
    a = analyze(from_answers(SPEC_DEFAULTS))
    room = from_answers(SPEC_DEFAULTS)
    assert (room.seating.seats, room.occupants) == (53, 26)
    assert round(a.absorption_total, 1) == 20.0
    assert round(a.t60, 2) == 2.06
    assert a.verdict.key == "muddy"


def test_default_layout_r4():
    """1 door on wall E (opposite the source), 3 windows on each long wall, all fitting."""
    from sada.catalog import from_answers
    from sada.physics import validate_openings
    room = from_answers(SPEC_DEFAULTS)
    doors = [o for o in room.openings if o.kind == "door"]
    assert len(doors) == 1 and doors[0].wall == "E"
    for wall in ("S", "N"):
        assert sum(1 for o in room.openings if o.kind == "window" and o.wall == wall) == 3
    validate_openings(room)
    assert room.source.x == 1.5 and room.source.y == room.width / 2


@pytest.mark.parametrize("size", list(SPEC["size"]))
@pytest.mark.parametrize("windows", list(SPEC["windows"]))
def test_every_size_and_window_option_fits(size, windows):
    from sada.catalog import from_answers
    from sada.physics import validate_openings
    validate_openings(from_answers({**SPEC_DEFAULTS, "size": size, "windows": windows, "doors": "two_wooden"}))


def test_door_gap_area_per_door():
    from sada.catalog import from_answers
    from sada.physics import elements
    room = from_answers({**SPEC_DEFAULTS, "door_gap": "gap_1_5cm"})
    gap = next(e for e in elements(room) if e.element.startswith("gap_"))
    assert gap.area == pytest.approx(0.0135) and gap.alpha == 1.0


def test_curtains_replace_window_alpha():
    """FR-004b: curtains change the window α; walls are untouched."""
    from sada.catalog import from_answers
    room = from_answers({**SPEC_DEFAULTS, "curtains": "heavy_drapes"})
    wins = [o for o in room.openings if o.kind == "window"]
    assert wins and all(o.alpha == 0.55 and o.label == "Heavy drapes" for o in wins)
    assert room.walls.alpha == 0.02


def test_occupants_override_bounded():
    from sada.catalog import from_answers
    with pytest.raises(ValueError, match="capacity"):
        from_answers(SPEC_DEFAULTS, {"occupants": 54})
