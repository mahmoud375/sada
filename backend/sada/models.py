"""Pydantic models mirroring data-model.md shapes (T006)."""
from __future__ import annotations

from enum import Enum
from typing import Annotated, Optional

from pydantic import BaseModel, Field


class OpeningKind(str, Enum):
    door = "door"
    window = "window"


class Wall(str, Enum):
    S = "S"
    N = "N"
    W = "W"
    E = "E"


Alpha = Annotated[float, Field(ge=0.0, le=1.0)]


class Surface(BaseModel):
    label: str
    alpha: Alpha


class Opening(BaseModel):
    id: str
    kind: OpeningKind
    label: str
    width: float = Field(gt=0)
    height: float = Field(gt=0)
    alpha: Alpha
    wall: Wall
    offset: float = Field(ge=0)
    gap_height: float = Field(ge=0, default=0.0)  # doors only


class Point(BaseModel):
    x: float
    y: float


class Seating(BaseModel):
    label: str
    seats: int = Field(ge=0)
    empty_alpha: float = Field(ge=0)


class RoomSpec(BaseModel):
    name: str
    room_type: str
    t60_band: tuple[float, float]
    length: float = Field(ge=2.0, le=50.0)
    width: float = Field(ge=2.0, le=50.0)
    height: float = Field(ge=2.0, le=15.0)
    walls: Surface
    ceiling: Surface
    floor: Surface
    openings: list[Opening] = []
    seating: Seating
    occupants: int = Field(ge=0)
    lw: float = Field(ge=50.0, le=120.0)
    q: float
    source: Point


class WizardAnswers(BaseModel):
    answers: dict[str, str]


class Overrides(BaseModel):
    """Side-panel slider overrides — all optional, ranges from data-model.md."""
    length: Optional[Annotated[float, Field(ge=2.0, le=50.0)]] = None
    width: Optional[Annotated[float, Field(ge=2.0, le=50.0)]] = None
    height: Optional[Annotated[float, Field(ge=2.0, le=15.0)]] = None
    occupants: Optional[int] = Field(default=None, ge=0)
    lw: Optional[Annotated[float, Field(ge=50.0, le=120.0)]] = None


class SurfaceElement(BaseModel):
    element: str
    label: str
    area: float
    alpha: float
    absorption: float
    share: float = 0.0
    reflected: float
    treatable: bool


class Verdict(BaseModel):
    key: str   # ideal|dry|live|muddy
    label: str
    tone: str  # good|caution|bad
    band: tuple[float, float]


class HeatmapData(BaseModel):
    nx: int
    ny: int
    dx: float
    dy: float
    values: list[float]  # dB, row-major, rounded to 0.1
    min: float
    max: float


class CornerSPL(BaseModel):
    x: float
    y: float
    spl: float


class FieldPoint(BaseModel):
    r: float
    direct: float
    reverberant: float
    total: float


class GrowthDecay(BaseModel):
    intensity: list[dict]  # [{t, i}] in W/m²
    level: list[dict]      # [{t, db}] relative to steady state
    steady: float          # I∞ = W/A
    t_stop: float          # time the source stops (= 5τ)


class ListenerReadout(BaseModel):
    point: Point
    distance: float
    clamped: bool
    spl: float
    direct_db: float
    reverberant_db: float
    direct_share: float
    inside_rc: bool


class Analysis(BaseModel):
    volume: float
    surface_total: float
    absorption_total: float
    alpha_mean: float
    t60: float
    tau: float
    decay_rate: float
    room_constant: float
    critical_distance: float
    verdict: Verdict
    breakdown: list[SurfaceElement]
    treat_first: str
    heatmap: HeatmapData
    corners: list[CornerSPL]
    field_curve: list[FieldPoint]
    growth_decay: GrowthDecay
    listener: Optional[ListenerReadout] = None
    solution: list["SolutionStep"] = []


class SolutionStep(BaseModel):
    id: str
    title: str
    eq: Optional[str] = None   # lecture equation number, e.g. "11.14"
    latex: str
    note: Optional[str] = None


class Row(BaseModel):
    model_config = {"populate_by_name": True}

    quantity: str
    unit: str
    printed: Optional[float] = None
    golden: float
    computed: float
    precision: int
    pass_: bool = Field(alias="pass")
    note: Optional[str] = None


class VerificationPreset(BaseModel):
    id: str
    title: str
    source: str
    rows: list[Row]
    room: Optional[RoomSpec] = None
    note: Optional[str] = None
    solution: list[SolutionStep] = []
    params: Optional[dict[str, float]] = None


Analysis.model_rebuild()
